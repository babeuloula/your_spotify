import { endOfDay } from "date-fns";
import {
  getNow,
  getPresetIndexFromIntervalDetail,
  getUserBasedIndexFromIntervalDetail,
  IntervalDetail,
  presetIntervals,
  userBasedIntervals,
} from "../../../intervals";
import { ReduxIntervalDetail } from "./types";

export function intervalDetailToRedux(
  intervalDetail: IntervalDetail,
): ReduxIntervalDetail {
  switch (intervalDetail.type) {
    case "preset": {
      return {
        type: "preset",
        index: getPresetIndexFromIntervalDetail(intervalDetail),
      };
    }
    case "userbased": {
      return {
        type: "userbased",
        index: getUserBasedIndexFromIntervalDetail(intervalDetail),
      };
    }
    case "custom": {
      return {
        type: "custom",
        interval: intervalDetail.interval,
        untilNow: intervalDetail.untilNow,
      };
    }
    default: {
      return { type: "custom", interval: presetIntervals[0].interval };
    }
  }
}

export function fromReduxIntervalDetail(
  intervalDetail: ReduxIntervalDetail,
): IntervalDetail {
  switch (intervalDetail.type) {
    case "preset": {
      return presetIntervals[intervalDetail.index]!;
    }
    case "userbased": {
      return userBasedIntervals[intervalDetail.index]!;
    }
    case "custom": {
      return {
        type: "custom",
        name: "custom",
        interval: intervalDetail.untilNow
          ? // Ranges without an end follow the current day
            { ...intervalDetail.interval, end: endOfDay(getNow()) }
          : intervalDetail.interval,
        untilNow: intervalDetail.untilNow,
      };
    }
    default: {
      return presetIntervals[0];
    }
  }
}
