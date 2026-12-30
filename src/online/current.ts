import { SCOREBOARD_URL } from "../config";
import { profile } from "../profile/current";
import { Scoreboard } from "./Scoreboard";

export const scoreboard = new Scoreboard(SCOREBOARD_URL, profile, (url, options) => fetch(url, options));
