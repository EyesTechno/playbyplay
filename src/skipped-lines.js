const FIRST_NEWS_MILLISECONDS = 1000;

// Counts the lines that run without events.
export class SkippedLines {
  // How many times each line ran.
  times = new Map();
  newsAfter = FIRST_NEWS_MILLISECONDS;
  // The last one.
  siteId;
  values;

  constructor(start) {
    this.start = start;
  }

  add(siteId, line, values) {
    this.siteId = siteId;
    this.values = values;
    const known = this.times.get(siteId);
    if (known) known.times++;
    else this.times.set(siteId, { line, times: 1 });
  }

  // After one second, two, four...
  isNewsTime(now) {
    if (now - this.start < this.newsAfter) return false;
    this.newsAfter *= 2;
    return true;
  }

  summary() {
    const sites = [...this.times.values()];
    const lines = sites.map(({ line }) => line);
    return {
      times: Math.max(...sites.map(({ times }) => times)),
      from: Math.min(...lines),
      to: Math.max(...lines),
    };
  }
}
