export interface TChainConfig {
  endpoint: string;
}

export const chainConfig = {
  chain: {
    endpoint: {
      doc: 'chain websocket url',
      format: String,
      default: '',
      env: 'CHAIN_WS',
    },
  },
};
