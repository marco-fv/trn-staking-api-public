export interface TIndexerConfig {
  graphqlUrl: string;
}

export const indexerConfig = {
  indexer: {
    graphqlUrl: {
      doc: 'GraphQL URL for the indexer',
      default: '',
      env: 'INDEXER_GRAPHQL_URL',
      arg: 'indexerGraphqlUrl',
    },
  },
};
