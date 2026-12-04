// story.js — data only. The seven fragments of the Meridian's final log and the four endings.
//
// Each transmission is stored exactly as the operator receives it. "targets" lists the words
// burned out by static, in the order they appear. A target word is located in the text by a
// case-insensitive whole-word match; its original casing stays in the sentence. Repeats (dark,
// children, station, light) become ECHO words when the earlier copy was restored.

export const TRANSMISSIONS = [
  {
    text: 'Meridian calling any station that still keeps a light for us. The ship is whole, the crew is calm, and nobody here is afraid.',
    targets: [
      { word: 'station', clue: 'A post where a keeper waits and listens.' },
      { word: 'light', clue: 'What a lamp lends the dark.' },
    ],
  },
  {
    text: 'On the forty-first night, a storm of glass dust took the antenna, and the dark came up to listen.',
    targets: [
      { word: 'antenna', clue: "The ship's ear, raised toward home." },
      { word: 'dark', clue: 'The night between the stars.' },
    ],
  },
  {
    text: 'We sealed the garden deck at dawn. The seedlings do not know the sky is gone, and we do not tell them.',
    targets: [
      { word: 'garden', clue: 'The deck where green things grow.' },
      { word: 'seedlings', clue: 'Young plants that trust the light.' },
    ],
  },
  {
    text: 'The beacon turns above the mast though no hand tends it. In the dark beneath it, we wind its heart and call that prayer.',
    targets: [
      { word: 'beacon', clue: 'A turning light that says: we are here.' },
      { word: 'dark', clue: 'The night between the stars.' },
    ],
  },
  {
    text: 'Do not send rescue. Send coordinates for a quieter star, and a song the children have not heard.',
    targets: [
      { word: 'rescue', clue: 'Help that travels toward trouble.' },
      { word: 'children', clue: 'The young ones, born between stars.' },
    ],
  },
  {
    text: 'The children draw Earth from stories. Blue is the colour they argue about; none of them has seen the sea.',
    targets: [
      { word: 'children', clue: 'The young ones, born between stars.' },
      { word: 'sea', clue: "Earth's great water, wide and salt." },
    ],
  },
  {
    text: 'We are not lost, little station. We are the signal now. Keep your light burning; we are coming home.',
    targets: [
      { word: 'station', clue: 'A post where a keeper waits and listens.' },
      { word: 'signal', clue: 'A voice folded into static.' },
      { word: 'light', clue: 'What a lamp lends the dark.' },
      { word: 'home', clue: 'The place every compass wants.' },
    ],
  },
];

// The log's last entry, one per rank tier. Keyed by the rank title that rankFor() returns.
export const ENDINGS = {
  'VOICE OF THE MERIDIAN':
    'All seven fragments came home clean, and the Meridian answers on a channel that was never on any chart. The post keeps the light burning because the ship asked, and because a voice is a light of another kind. Somewhere past the glass dust, a colony is being born out of a sentence you put back together.',
  'SIGNAL KEEPER':
    'Six fragments come home; one line stays stuck in the static. It is enough for the Meridian to know the post is still listening, and enough for the post to know the ship is still out there. You keep the log pinned beside the receiver and read it on night watch, keeping the parts that came through and keeping the light for the part that did not.',
  'NIGHT OPERATOR':
    'Not every fragment survives the static, but the ones that do are enough to plot a course away from the noise. The Meridian is a scatter of half-lines on the plot now: a garden, a beacon, a promise not to be afraid. You log the contact, pour cold coffee, and watch the dark for the next reply.',
  'STATIC LISTENER':
    'Most of the log is gone, swallowed between bursts, and what remains reads like a ship speaking from underwater. Still, the post heard it: someone out there was trying to say the word home. You keep the receiver warm and the frequency open, because static is only a message that has not arrived yet.',
};
