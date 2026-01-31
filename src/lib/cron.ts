import cronstrue from 'cronstrue';

export interface CronTextResult {
  status: boolean;
  value?: string;
}

export const getCronText = (cronString: string): CronTextResult => {
  try {
    const value = cronstrue.toString(cronString.trim());
    return { status: true, value };
  } catch {
    return { status: false };
  }
};
