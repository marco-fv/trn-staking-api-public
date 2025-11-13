export interface TStakingConfig {
  rewardCircle: number;
  vortexBaseUrl: string;
  vortexApiToken: string;
}

export const stakingConfig = {
  staking: {
    rewardCircle: {
      doc: 'Number of eras in a Reward circle ',
      default: 90,
      env: 'REWARD_CIRCLE',
      arg: 'rewardCircle',
    },
    vortexBaseUrl: {
      doc: 'Vortex base url',
      default: '',
      env: 'VORTEX_BASE_URL',
      arg: 'vortexBaseUrl',
    },
    vortexApiToken: {
      doc: 'Vortex api token',
      default: '',
      env: 'VORTEX_API_TOKEN',
      arg: 'vortexApiToken',
    },
  },
};
