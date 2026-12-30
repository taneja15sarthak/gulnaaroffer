/* The wheel. The site and the mailbox both read this file.
   Every slice has the same chance, so to make a prize rarer give it fewer slices.
   Now, out of 9: 5% = 2, 7% = 2, 10% = 1, 15% on 2 = 1, free shipping = 1, better luck = 2. */
(function (root) {
  const PRIZES = {
    five:    { label: '5% discount',               lines: ['5%', 'off'],                 win: true,  fill: '#f0d5a0', ink: '#6b1f1c' },
    seven:   { label: '7% discount',               lines: ['7%', 'off'],                 win: true,  fill: '#b4513f', ink: '#fff3e2' },
    ten:     { label: '10% discount',              lines: ['10%', 'off'],                win: true,  fill: '#c99a45', ink: '#4a1411' },
    fifteen: { label: '15% discount on 2 items',   lines: ['15%', 'off on', '2 items'], win: true, fill: '#6b1f1c', ink: '#ffdf9e' },
    shipping: { label: 'Free shipping',             lines: ['', 'Free', 'shipping'],     win: true,  fill: '#dc9a86', ink: '#4a1411' },
    luck:    { label: 'Better luck next time',     lines: ['', 'Better luck', 'next time'], win: false, fill: '#fbe9d6', ink: '#7d3a30' }
  };
  const SLICES = ['five', 'seven', 'luck', 'fifteen', 'five', 'shipping', 'seven', 'luck', 'ten'];
  // Last day to spin and to use a prize, up to midnight in India
  const LAST_DAY = '16 January 2027', ENDS = Date.parse('2027-01-17T00:00:00+05:30');
  const api = { PRIZES, SLICES, LAST_DAY, ENDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GULNAAR = api;
})(typeof self !== 'undefined' ? self : this);
