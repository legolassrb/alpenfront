import { isScoreList, type Profile, type ScoreEntry } from "../profile/profile";

export type Fetch = (url: string, options?: RequestInit) => Promise<Response>;

const PATIENCE_MS = 8000;

/**
 * The scoreboard shared by everyone who plays. The game never waits for it: without a connection,
 * finished runs stay in the browser and are sent on a later try.
 */
export class Scoreboard {
  /** The best players of all, as last seen. */
  best: ScoreEntry[] = [];
  private readonly places = new Map<string, number>();
  private sending: Promise<void> = Promise.resolve();

  constructor(
    /** Empty while there is no scoreboard, and then nothing is sent. */
    private readonly url: string,
    private readonly profile: Profile,
    private readonly fetch: Fetch,
  ) {}

  get isOn(): boolean {
    return this.url !== "";
  }

  /** Sends the runs that haven't reached the scoreboard yet. */
  send(): Promise<void> {
    // One after another, so that no run is sent twice at once.
    this.sending = this.sending.then(() => this.sendAll());
    return this.sending;
  }

  /** The place of a name's best run among all players, once every run has been sent. */
  async placeOf(name: string): Promise<number | undefined> {
    await this.sending;
    return this.profile.unsent.length === 0 ? this.places.get(name) : undefined;
  }

  /** Fetches the best players, and says whether that worked. */
  async load(): Promise<boolean> {
    await this.sending;
    const answer = (await this.ask())?.body as { scores?: unknown } | undefined;
    if (!isScoreList(answer?.scores)) return false;
    this.best = answer.scores;
    return true;
  }

  private async sendAll(): Promise<void> {
    if (!this.isOn) return;
    for (const entry of this.profile.unsent) {
      const answer = await this.ask({ method: "POST", body: JSON.stringify({ ...entry, player: this.profile.player }) });
      // A refused run would be refused again. Anything else may work later.
      const isRefused = answer?.status === 400;
      if (!answer || (answer.status !== 200 && !isRefused)) return;
      this.profile.markSent(entry);
      const { place } = (answer.body ?? {}) as { place?: unknown };
      if (Number.isInteger(place)) this.places.set(entry.name, place as number);
    }
  }

  private async ask(options: RequestInit = {}): Promise<{ status: number; body: unknown } | undefined> {
    if (!this.isOn) return undefined;
    try {
      const response = await this.fetch(this.url, { ...options, signal: AbortSignal.timeout(PATIENCE_MS) });
      return { status: response.status, body: await response.json() };
    } catch {
      return undefined;
    }
  }
}
