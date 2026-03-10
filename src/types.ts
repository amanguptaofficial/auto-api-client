export interface RouteInfo {
  method: string;
  path: string;
  handler: string;
  params?: string[];
  queryParams?: string[];
  bodySchema?: any;
  responseType?: string;
  description?: string;
}

export interface GeneratorOptions {
  outputDir?: string;
  baseUrl?: string;
  framework?: 'express' | 'fastify';
  generateHooks?: boolean;
  generateTypes?: boolean;
  clientName?: string;
  hooksLibrary?: 'react-query' | 'swr' | 'custom';
}

export interface ParsedRoute {
  method: string;
  path: string;
  originalPath: string;
  params: string[];
  queryParams: string[];
  handlerName: string;
  fullHandlerPath: string;
}
