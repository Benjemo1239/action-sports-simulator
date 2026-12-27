export const CHALLENGE_BY_PISTE = {
  normal: {
    title: 'Torjäger',
    metric: 'gates',
    target: 6,
    unit: 'Tore',
    description: 'Fahre durch mindestens 6 von 8 Slalom-Toren.',
  },
  park: {
    title: 'Park Line',
    metric: 'points',
    target: 700,
    unit: 'Punkte',
    description: 'Sammle mindestens 700 Trickpunkte.',
  },
  freestyle: {
    title: 'Freestyle Flow',
    metric: 'points',
    target: 1000,
    unit: 'Punkte',
    description: 'Sammle mindestens 1.000 Trickpunkte.',
  },
  'big-air': {
    title: 'Big Air',
    metric: 'points',
    target: 1400,
    unit: 'Punkte',
    description: 'Sammle mindestens 1.400 Trickpunkte.',
  },
};

export const getChallenge = (piste) => CHALLENGE_BY_PISTE[piste] ?? CHALLENGE_BY_PISTE.park;

export const getChallengeProgress = (challenge, { gatesPassed = 0, bonusPoints = 0 } = {}) =>
  challenge.metric === 'gates' ? gatesPassed : bonusPoints;

export const isChallengeComplete = (challenge, progress) => progress >= challenge.target;

export const formatChallengeProgress = (challenge, progress) =>
  `${Math.min(progress, challenge.target)} / ${challenge.target} ${challenge.unit}`;
