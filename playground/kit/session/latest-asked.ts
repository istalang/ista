/**
 * Which of several asks is the latest, for whoever asks again before the last one was answered: a
 * slower, older answer never takes the place of a newer one's.
 */

/** Begins an ask each time it is called; what it gives says whether that ask is still the latest. */
export function latestAsked(): () => () => boolean {
  let asks = 0;
  return () => {
    asks += 1;
    const mine = asks;
    return () => mine === asks;
  };
}
