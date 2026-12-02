import { appConfig } from "../config.js";

// Standalone preview (`?demo=1`): the package's own fictional sample journey
// (the same rows an install merges), held in appConfig.demoJourney and never
// written anywhere.

export const demoProvider = {
  name: "demo",
  async getState() {
    const records = (appConfig.demoJourney ?? appConfig.demoRecords).map((record) => ({ ...record }));
    return {
      provider: { ok: true, name: "demo", mode: "demo", deployment: appConfig.deployment, readOnly: true },
      bases: appConfig.bases,
      records,
      pageInfo: {},
      totalCount: {},
      changeRequests: [],
      changeRequestPageInfo: { nextCursor: null, limit: 20 },
    };
  },
  async loadMore() {
    return { records: [], nextCursor: null };
  },
  async getRecord(key, recordId) {
    const record = (appConfig.demoJourney ?? appConfig.demoRecords).find(
      (candidate) => candidate.baseKey === key && candidate.id === recordId,
    );
    if (!record) throw new Error("RECORD_NOT_FOUND");
    return record;
  },
};
