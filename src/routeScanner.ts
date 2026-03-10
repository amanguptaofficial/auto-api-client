import * as fs from 'fs';
import * as path from 'path';
import { glob } from 'glob';
import { ParsedRoute } from './types';

export class RouteScanner {
  private routes: ParsedRoute[] = [];

  /**
   * Scan Express/Fastify route files and extract route information
   */
  async scanRoutes(
    entryPoint: string,
    framework: 'express' | 'fastify' = 'express'
  ): Promise<ParsedRoute[]> {
    this.routes = [];
    
    const files = await this.findRouteFiles(entryPoint);
    
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf-8');
      const routes = this.extractRoutes(content, file, framework);
      this.routes.push(...routes);
    }

    return this.routes;
  }

  /**
   * Find all route files in the project (supports both JS and TS)
   */
  private async findRouteFiles(entryPoint: string): Promise<string[]> {
    const entryDir = path.dirname(entryPoint);
    const entryExt = path.extname(entryPoint);
    
    // Support both .js and .ts entry points
    const patterns = [
      '**/*.routes.ts',
      '**/*.routes.js',
      '**/*.routes.tsx',
      '**/*.routes.jsx',
      '**/routes/**/*.ts',
      '**/routes/**/*.js',
      '**/routes/**/*.tsx',
      '**/routes/**/*.jsx',
      '**/api/**/*.ts',
      '**/api/**/*.js',
      '**/api/**/*.tsx',
      '**/api/**/*.jsx',
      '**/*.controller.ts',
      '**/*.controller.js',
      '**/*.controller.tsx',
      '**/*.controller.jsx',
    ];
    
    // Also include the entry point file itself if it's a route file
    if (fs.existsSync(entryPoint)) {
      patterns.push(entryPoint);
    }

    const allFiles: string[] = [];
    
    for (const pattern of patterns) {
      const files = await glob(pattern, {
        cwd: entryDir,
        absolute: true,
        ignore: [
          '**/node_modules/**',
          '**/dist/**',
          '**/build/**',
          '**/*.test.ts',
          '**/*.test.js',
          '**/*.spec.ts',
          '**/*.spec.js'
        ]
      });
      allFiles.push(...files);
    }

    // Also check the entry point file
    if (fs.existsSync(entryPoint)) {
      allFiles.push(path.resolve(entryPoint));
    }

    return [...new Set(allFiles)];
  }

  /**
   * Extract route definitions from file content
   */
  private extractRoutes(
    content: string,
    filePath: string,
    framework: 'express' | 'fastify'
  ): ParsedRoute[] {
    const routes: ParsedRoute[] = [];
    const lines = content.split('\n');
    
    // Match Express/Fastify route patterns
    const routePatterns = [
      // app.get('/path', handler)
      /(?:app|router)\.(get|post|put|patch|delete|options|head)\s*\(\s*['"`]([^'"`]+)['"`]\s*,\s*([^,)]+)/g,
      // router.get('/path', handler)
      /router\.(get|post|put|patch|delete|options|head)\s*\(\s*['"`]([^'"`]+)['"`]\s*,\s*([^,)]+)/g,
    ];

    for (const pattern of routePatterns) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const method = match[1].toUpperCase();
        const routePath = match[2];
        const handler = match[3].trim();

        const params = this.extractParams(routePath);
        const queryParams = this.extractQueryParams(content, routePath);
        const handlerName = this.extractHandlerName(handler);
        const fullHandlerPath = this.resolveHandlerPath(handler, filePath);

        routes.push({
          method,
          path: routePath,
          originalPath: routePath,
          params,
          queryParams,
          handlerName,
          fullHandlerPath,
        });
      }
    }

    return routes;
  }

  /**
   * Extract path parameters from route path
   */
  private extractParams(path: string): string[] {
    const paramPattern = /:(\w+)/g;
    const params: string[] = [];
    let match;
    
    while ((match = paramPattern.exec(path)) !== null) {
      params.push(match[1]);
    }
    
    return params;
  }

  /**
   * Extract query parameters (basic detection from code comments or validation)
   */
  private extractQueryParams(content: string, routePath: string): string[] {
    // Try to find query param validation or comments
    const queryPattern = /(?:query|req\.query)\.(\w+)/g;
    const params: string[] = [];
    let match;
    
    while ((match = queryPattern.exec(content)) !== null) {
      if (!params.includes(match[1])) {
        params.push(match[1]);
      }
    }
    
    return params;
  }

  /**
   * Extract handler function name
   */
  private extractHandlerName(handler: string): string {
    // Remove arrow functions, extract function name
    const nameMatch = handler.match(/(\w+)\s*(?:\(|=>)/);
    if (nameMatch) {
      return nameMatch[1];
    }
    
    // Fallback to generic name
    return 'handler';
  }

  /**
   * Resolve full path to handler function
   */
  private resolveHandlerPath(handler: string, filePath: string): string {
    // If it's an imported function, try to resolve it
    if (handler.includes('.')) {
      return handler;
    }
    
    // Otherwise, it's likely in the same file
    return path.relative(process.cwd(), filePath).replace(/\\/g, '/');
  }
}
