export interface TCorsConfig {
  origin: string;
  methods: string;
}

export const corsConfig = {
  cors: {
    origin: {
      doc: 'Cors origin',
      format: String,
      default: '*',
      env: 'CORS_ORIGIN',
    },
    methods: {
      doc: 'Cors methods',
      format: String,
      default: '',
      env: 'CORS_METHODS',
    },
  },
};
