export interface TCronConfig {
  calculateWorkPointsCron: string;
  fetchVortexCron: string;
}

export const cronConfig = {
  cron: {
    calculateWorkPointsCron: {
      doc: 'Cron expression for calculating work points, daily at the end of each era',
      default: '0 0 */1 * *',
      env: 'CALCULATE_WORK_POINTS_CRON',
      arg: 'calculateWorkPointsCron',
    },
    fetchVortexCron: {
      doc: 'Cron expression for fetching vortex data, daily at the end of each era',
      default: '0 */5 * * * *',
      env: 'FETCH_VORTEX_CRON',
      arg: 'fetchVortexCron',
    },
  },
};
