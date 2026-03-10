import { ParsedRoute, GeneratorOptions } from './types';
import * as fs from 'fs';
import * as path from 'path';

export class ClientGenerator {
  private options: Required<GeneratorOptions>;

  constructor(options: GeneratorOptions = {}) {
    this.options = {
      outputDir: options.outputDir || './generated',
      baseUrl: options.baseUrl || 'process.env.API_URL || "http://localhost:3000"',
      framework: options.framework || 'express',
      generateHooks: options.generateHooks !== false,
      generateTypes: options.generateTypes !== false,
      clientName: options.clientName || 'ApiClient',
      hooksLibrary: options.hooksLibrary || 'react-query',
    };
  }

  /**
   * Generate TypeScript client from routes
   */
  async generate(routes: ParsedRoute[]): Promise<void> {
    // Ensure output directory exists
    if (!fs.existsSync(this.options.outputDir)) {
      fs.mkdirSync(this.options.outputDir, { recursive: true });
    }

    // Generate types
    if (this.options.generateTypes) {
      await this.generateTypes(routes);
    }

    // Generate client
    await this.generateClient(routes);

    // Generate React hooks if requested
    if (this.options.generateHooks) {
      await this.generateHooks(routes);
    }
  }

  /**
   * Generate TypeScript type definitions
   */
  private async generateTypes(routes: ParsedRoute[]): Promise<void> {
    const typesContent = this.buildTypesFile(routes);
    const typesPath = path.join(this.options.outputDir, 'types.ts');
    fs.writeFileSync(typesPath, typesContent);
  }

  /**
   * Generate API client class
   */
  private async generateClient(routes: ParsedRoute[]): Promise<void> {
    const clientContent = this.buildClientFile(routes);
    const clientPath = path.join(this.options.outputDir, 'client.ts');
    fs.writeFileSync(clientPath, clientContent);
  }

  /**
   * Generate React hooks
   */
  private async generateHooks(routes: ParsedRoute[]): Promise<void> {
    const hooksContent = this.buildHooksFile(routes);
    const hooksPath = path.join(this.options.outputDir, 'hooks.ts');
    fs.writeFileSync(hooksPath, hooksContent);
  }

  /**
   * Build types file content
   */
  private buildTypesFile(routes: ParsedRoute[]): string {
    const imports = `// Auto-generated types
// Do not edit manually

`;

    const requestTypes = routes.map(route => {
      const paramsType = route.params.length > 0
        ? `{ ${route.params.map(p => `${p}: string | number`).join('; ')} }`
        : '{}';
      
      const queryType = route.queryParams.length > 0
        ? `{ ${route.queryParams.map(p => `${p}?: string | number`).join('; ')} }`
        : '{}';

      const methodName = this.toCamelCase(route.path);
      const requestTypeName = `${this.toPascalCase(methodName)}Request`;

      return `
export interface ${requestTypeName} {
  params?: ${paramsType};
  query?: ${queryType};
  body?: any;
}`;
    }).join('\n');

    const responseTypes = routes.map(route => {
      const methodName = this.toCamelCase(route.path);
      const responseTypeName = `${this.toPascalCase(methodName)}Response`;
      
      return `
export type ${responseTypeName} = any;`;
    }).join('\n');

    return imports + requestTypes + '\n' + responseTypes;
  }

  /**
   * Build client file content
   */
  private buildClientFile(routes: ParsedRoute[]): string {
    const baseUrl = this.options.baseUrl;
    // Ensure baseUrl is properly quoted if it's a string literal
    const baseUrlValue = baseUrl.startsWith('process.env') || baseUrl.startsWith('"') || baseUrl.startsWith("'")
      ? baseUrl
      : `"${baseUrl}"`;
    
    const imports = `// Auto-generated API client
// Do not edit manually

`;

    const classStart = `
export class ${this.options.clientName} {
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || ${baseUrlValue};
  }

  private async request<T>(
    method: string,
    path: string,
    options?: {
      params?: Record<string, any>;
      query?: Record<string, any>;
      body?: any;
      headers?: Record<string, string>;
    }
  ): Promise<T> {
    let url = \`\${this.baseUrl}\${path}\`;
    
    // Replace path parameters
    if (options?.params) {
      Object.keys(options.params).forEach(key => {
        url = url.replace(\`:\${key}\`, String(options.params![key]));
      });
    }

    // Add query parameters
    if (options?.query) {
      const queryString = new URLSearchParams(
        Object.entries(options.query)
          .filter(([_, v]) => v !== undefined && v !== null)
          .map(([k, v]) => [k, String(v)])
      ).toString();
      if (queryString) {
        url += \`?\${queryString}\`;
      }
    }

    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      body: options?.body ? JSON.stringify(options.body) : undefined,
    });

    if (!response.ok) {
      throw new Error(\`API Error: \${response.status} \${response.statusText}\`);
    }

    return response.json();
  }
`;

    const methods = routes.map(route => {
      const methodName = this.toCamelCase(route.path);
      const requestType = `${this.toPascalCase(methodName)}Request`;
      const responseType = `${this.toPascalCase(methodName)}Response`;
      
      const params = route.params.length > 0
        ? `params: { ${route.params.map(p => `${p}: string | number`).join('; ')} }`
        : '';
      
      const query = route.queryParams.length > 0
        ? `query?: { ${route.queryParams.map(p => `${p}?: string | number`).join('; ')} }`
        : '';
      
      const body = ['POST', 'PUT', 'PATCH'].includes(route.method)
        ? 'body?: any'
        : '';

      const args = [params, query, body].filter(Boolean).join(', ');

      const requestOptions: string[] = [];
      if (params) requestOptions.push('params');
      if (query) requestOptions.push('query');
      if (body) requestOptions.push('body');

      return `
  /**
   * ${route.method} ${route.path}
   */
  async ${methodName}(${args}): Promise<${responseType}> {
    return this.request<${responseType}>(
      '${route.method}',
      '${route.path}',
      {
        ${requestOptions.join(',\n        ')}
      }
    );
  }`;
    }).join('\n');

    const classEnd = `
}
`;

    return imports + classStart + methods + classEnd;
  }

  /**
   * Build React hooks file content
   */
  private buildHooksFile(routes: ParsedRoute[]): string {
    const library = this.options.hooksLibrary;
    
    if (library === 'react-query') {
      return this.buildReactQueryHooks(routes);
    } else if (library === 'swr') {
      return this.buildSWRHooks(routes);
    } else {
      return this.buildCustomHooks(routes);
    }
  }

  /**
   * Build React Query hooks
   */
  private buildReactQueryHooks(routes: ParsedRoute[]): string {
    const imports = `// Auto-generated React hooks (React Query)
// Do not edit manually

import { useQuery, useMutation, UseQueryOptions, UseMutationOptions } from '@tanstack/react-query';
import { ${this.options.clientName} } from './client';

const apiClient = new ${this.options.clientName}();

`;

    const queryHooks = routes
      .filter(route => ['GET', 'HEAD', 'OPTIONS'].includes(route.method))
      .map(route => {
        const methodName = this.toCamelCase(route.path);
        const hookName = `use${this.toPascalCase(methodName)}`;
        const responseType = `${this.toPascalCase(methodName)}Response`;
        
        const params = route.params.length > 0
          ? `params: { ${route.params.map(p => `${p}: string | number`).join('; ')} }`
          : '';
        
        const query = route.queryParams.length > 0
          ? `query?: { ${route.queryParams.map(p => `${p}?: string | number`).join('; ')} }`
          : '';

        const args = [params, query].filter(Boolean);
        const options = `options?: UseQueryOptions<${responseType}>`;

        const queryKeyParts = [`'${methodName}'`];
        if (params) queryKeyParts.push('params');
        if (query) queryKeyParts.push('query');

        const queryFnArgs = [params, query].filter(Boolean).join(', ');

        return `
export function ${hookName}(
  ${args.length > 0 ? `${args.join(', ')}, ` : ''}${options}
) {
  return useQuery<${responseType}>({
    queryKey: [${queryKeyParts.join(', ')}],
    queryFn: () => apiClient.${methodName}(${queryFnArgs}),
    ...options,
  });
}`;
      }).join('\n');

    const mutationHooks = routes
      .filter(route => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(route.method))
      .map(route => {
        const methodName = this.toCamelCase(route.path);
        const hookName = `use${this.toPascalCase(methodName)}`;
        const responseType = `${this.toPascalCase(methodName)}Response`;
        
        const params = route.params.length > 0
          ? `params: { ${route.params.map(p => `${p}: string | number`).join('; ')} }`
          : '';
        
        const query = route.queryParams.length > 0
          ? `query?: { ${route.queryParams.map(p => `${p}?: string | number`).join('; ')} }`
          : '';

        const hasBody = ['POST', 'PUT', 'PATCH'].includes(route.method);
        const options = `options?: UseMutationOptions<${responseType}, Error, any>`;

        const mutationFnParts: string[] = [];
        if (hasBody) mutationFnParts.push('body');
        if (params) mutationFnParts.push('params');
        if (query) mutationFnParts.push('query');

        const apiCallArgs: string[] = [];
        if (params) apiCallArgs.push('params');
        if (query) apiCallArgs.push('query');
        if (hasBody) apiCallArgs.push('body');

        return `
export function ${hookName}(
  ${options}
) {
  return useMutation<${responseType}, Error, any>({
    mutationFn: (variables: { ${mutationFnParts.join('; ')} }) => {
      const { ${mutationFnParts.join(', ')} } = variables;
      return apiClient.${methodName}(${apiCallArgs.join(', ')});
    },
    ...options,
  });
}`;
      }).join('\n');

    return imports + queryHooks + '\n' + mutationHooks;
  }

  /**
   * Build SWR hooks
   */
  private buildSWRHooks(routes: ParsedRoute[]): string {
    return `// SWR hooks generation - coming soon
// For now, use React Query hooks
`;
  }

  /**
   * Build custom hooks
   */
  private buildCustomHooks(routes: ParsedRoute[]): string {
    return `// Custom hooks generation - coming soon
// For now, use React Query hooks
`;
  }

  /**
   * Convert route path to camelCase method name
   */
  private toCamelCase(path: string): string {
    return path
      .split('/')
      .filter(Boolean)
      .map((segment, index) => {
        const clean = segment.replace(/[:{}]/g, '');
        return index === 0
          ? clean
          : clean.charAt(0).toUpperCase() + clean.slice(1);
      })
      .join('');
  }

  /**
   * Convert string to PascalCase
   */
  private toPascalCase(str: string): string {
    const camel = this.toCamelCase(str);
    return camel.charAt(0).toUpperCase() + camel.slice(1);
  }
}
