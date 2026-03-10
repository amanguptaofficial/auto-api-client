#!/usr/bin/env node

import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import { RouteScanner } from './routeScanner';
import { ClientGenerator } from './clientGenerator';
import { GeneratorOptions } from './types';

const program = new Command();

program
  .name('auto-api-client')
  .description('Automatically generate TypeScript API clients and React hooks from your Express/Fastify routes')
  .version('1.0.0');

program
  .command('generate')
  .description('Generate API client from your server routes')
  .option('-e, --entry <file>', 'Entry point file (supports .js, .ts, .jsx, .tsx)', 'app.js')
  .option('-o, --output <dir>', 'Output directory for generated files', './generated')
  .option('-u, --base-url <url>', 'Base URL for API (default: process.env.API_URL || "http://localhost:3000")')
  .option('-f, --framework <type>', 'Framework type (express|fastify)', 'express')
  .option('--no-hooks', 'Skip generating React hooks')
  .option('--no-types', 'Skip generating TypeScript types')
  .option('-n, --client-name <name>', 'Name of the generated client class', 'ApiClient')
  .option('-l, --hooks-library <lib>', 'React hooks library (react-query|swr|custom)', 'react-query')
  .action(async (options) => {
    try {
      console.log('🚀 Starting API client generation...\n');

      const entryPoint = path.resolve(options.entry);
      
      if (!fs.existsSync(entryPoint)) {
        console.error(`❌ Error: Entry point file not found: ${entryPoint}`);
        process.exit(1);
      }

      console.log(`📂 Scanning routes from: ${entryPoint}`);
      
      const scanner = new RouteScanner();
      const routes = await scanner.scanRoutes(entryPoint, options.framework);

      if (routes.length === 0) {
        console.warn('⚠️  No routes found. Make sure your routes follow the pattern:');
        console.warn('   app.get("/path", handler) or router.post("/path", handler)');
        process.exit(1);
      }

      console.log(`✅ Found ${routes.length} route(s)\n`);

      const generatorOptions: GeneratorOptions = {
        outputDir: options.output,
        baseUrl: options.baseUrl,
        framework: options.framework,
        generateHooks: options.hooks !== false,
        generateTypes: options.types !== false,
        clientName: options.clientName,
        hooksLibrary: options.hooksLibrary,
      };

      const generator = new ClientGenerator(generatorOptions);
      await generator.generate(routes);

      console.log(`✨ Generated files in: ${path.resolve(options.output)}`);
      console.log('\n📦 Generated files:');
      
      if (generatorOptions.generateTypes) {
        console.log('   - types.ts (TypeScript type definitions)');
      }
      console.log('   - client.ts (API client class)');
      if (generatorOptions.generateHooks) {
        console.log('   - hooks.ts (React hooks)');
      }
      
      console.log('\n🎉 Done! Import and use in your frontend:');
      console.log(`   import { ${options.clientName} } from './generated/client';`);
      if (generatorOptions.generateHooks) {
        console.log(`   import { useGetUsers } from './generated/hooks';`);
      }

    } catch (error: any) {
      console.error('❌ Error:', error.message);
      if (error.stack) {
        console.error(error.stack);
      }
      process.exit(1);
    }
  });

program
  .command('watch')
  .description('Watch for route changes and regenerate client automatically')
  .option('-e, --entry <file>', 'Entry point file', 'app.js')
  .option('-o, --output <dir>', 'Output directory', './generated')
  .option('-f, --framework <type>', 'Framework type', 'express')
  .action(async (options) => {
    console.log('👀 Watching for changes...');
    console.log('   (Press Ctrl+C to stop)\n');

    // Simple watch implementation - can be enhanced with chokidar
    const generate = async () => {
      try {
        const scanner = new RouteScanner();
        const routes = await scanner.scanRoutes(path.resolve(options.entry), options.framework);
        
        const generator = new ClientGenerator({
          outputDir: options.output,
          framework: options.framework,
        });
        
        await generator.generate(routes);
        console.log(`✅ Regenerated at ${new Date().toLocaleTimeString()}`);
      } catch (error: any) {
        console.error('❌ Error:', error.message);
      }
    };

    // Initial generation
    await generate();

    // Watch for changes (simplified - use chokidar for production)
    const watchInterval = setInterval(async () => {
      await generate();
    }, 2000);

    process.on('SIGINT', () => {
      clearInterval(watchInterval);
      console.log('\n👋 Stopped watching');
      process.exit(0);
    });
  });

program.parse();
