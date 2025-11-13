export interface TAppConfig {
  env: string;
  port: number;
  generateEnvExample: boolean;
}

export const appConfig = {
  app: {
    env: {
      doc: 'The application environment.',
      format: ['production', 'development', 'test', 'local'],
      default: 'development',
      env: 'NODE_ENV',
      arg: 'env',
    },
    port: {
      doc: 'The port to bind.',
      format: 'port',
      default: 8080,
      env: 'PORT',
      arg: 'port',
    },
    generateEnvExample: {
      doc: 'Generate .env.example file',
      format: Boolean,
      default: false,
      env: 'GENERATE_ENV_EXAMPLE',
    },
  },
};
