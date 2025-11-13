export interface TMongodbConfig {
  uri: string;
}

export const mongodbConfig = {
  mongodb: {
    uri: {
      doc: 'The URI of the MongoDB database.',
      format: String,
      default: 'mongodb://localhost:27017/test',
      env: 'MONGODB_URI',
    },
  },
};
