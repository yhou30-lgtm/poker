/* "How to play" content. social.js shows it in a pop-up. Game facts (blinds, seats, controls) match index.html. */
window.PokerGuide = function(h){
  const SU = {'♠':0,'♥':1,'♦':2,'♣':3};
  const card = c => { const s = c.slice(-1), r = c.slice(0,-1);
    return h('span', {class:'card sm su'+SU[s]+(s==='♥'||s==='♦'?' red':''), 'aria-label':r+' of '+s}, r, h('span', null, s)); };
  const cards = list => h('div', {class:'rkc'}, list.split(' ').map(card));
  const p = (...k) => h('p', null, ...k);
  const h3 = t => h('h3', null, t);
  const ul = items => h('ul', null, items.map(i => h('li', null, ...[].concat(i))));
  const ol = items => h('ol', null, items.map(i => h('li', null, ...[].concat(i))));
  const note = (...k) => h('div', {class:'callout'}, ...k);
  const b = t => h('b', null, t);

  const basics = () => [
    h3('The goal'),
    p('This is Texas Hold\'em, the most common form of poker. You win chips by holding the best hand at the end, or by making everyone else fold. The chips here have no cash value.'),
    p('Every player gets two private cards, called ', b('hole cards'), '. Five shared cards, the ', b('community cards'), ', are dealt face up in the middle. Your hand is the best five cards you can make from any of those seven. You can use both hole cards, one, or none.'),
    h3('How one hand goes'),
    ol([
      [b('Blinds. '), 'Two players must put in forced bets before any cards are dealt, so there is something to win.'],
      [b('Deal. '), 'Each player gets two hole cards. Then the first round of betting happens (the preflop).'],
      [b('Flop. '), 'Three community cards are dealt. Another round of betting.'],
      [b('Turn. '), 'A fourth community card is dealt. Another round of betting.'],
      [b('River. '), 'A fifth and last community card. The final round of betting.'],
      [b('Showdown. '), 'Players still in the hand show their cards. The best five-card hand wins the pot.']
    ]),
    p('If everyone else folds at any point, the last player left wins the pot without showing their cards.'),
    h3('The button and the blinds'),
    p('A white ', b('D'), ' marks the dealer button. It moves one seat clockwise after each hand. The player after the button posts the ', b('small blind'), ' and the next player posts the ', b('big blind'), ' (twice the small blind).'),
    p('Before the flop, betting starts with the player after the big blind. After the flop, it starts with the first player still in the hand after the button. This means the button acts last on every later round, which is an advantage because you see what everyone else does first.')
  ];

  const betting = () => [
    h3('Your choices'),
    ul([
      [b('Fold. '), 'Give up your hand. You lose what you already put in, and you are out until the next hand.'],
      [b('Check. '), 'Pass without betting. Only allowed when nobody has bet in this round, or when you already match the biggest bet.'],
      [b('Call. '), 'Match the biggest bet so far.'],
      [b('Bet. '), 'Put chips in when nobody has bet yet this round.'],
      [b('Raise. '), 'Increase the biggest bet. Everyone else must then call, raise again, or fold.'],
      [b('All in. '), 'Bet every chip you have left.']
    ]),
    p('In this game, if you try to fold when you could check for free, it counts as a check. Folding for free would never be right anyway.'),
    h3('When a betting round ends'),
    p('A round ends when every player still in the hand has acted and has put in the same amount, or is all in. Then the next card is dealt.'),
    h3('No limit'),
    p('There is no cap on a bet. You can bet any amount from the minimum up to all of your chips. The minimum bet is the big blind. A raise must be at least as large as the previous bet or raise in that round. The game sets these limits for you with the slider.'),
    h3('All in and side pots'),
    p('If you are all in for less than the others have bet, you can only win as much from each player as you put in. The rest of their bets go into a separate ', b('side pot'), ' that only players with chips left can win.'),
    note(b('Example. '), 'Ann is all in for 50. Bo and Cy each put in 150. The main pot is 150 (50 from each of the three players) and all three can win it. The side pot is 200 (the extra 100 from Bo and Cy) and only Bo and Cy can win it. If Ann has the best hand she wins 150, and Bo and Cy compete for the 200.'),
    h3('Ties'),
    p('If two or more players have equally strong hands, they split the pot. Suits never break ties. If the pot does not divide evenly, the leftover chip goes to the tied winner who sits first after the button.')
  ];

  const RANKS = [
    ['Royal flush', 'A♠ K♠ Q♠ J♠ 10♠', 'Ace, king, queen, jack and ten, all of one suit. The best hand there is.'],
    ['Straight flush', '9♥ 8♥ 7♥ 6♥ 5♥', 'Five cards in a row, all of one suit.'],
    ['Four of a kind', 'Q♠ Q♥ Q♦ Q♣ 7♠', 'Four cards of the same rank, plus any fifth card.'],
    ['Full house', 'K♠ K♥ K♦ 4♣ 4♠', 'Three cards of one rank and two of another.'],
    ['Flush', 'A♦ J♦ 8♦ 6♦ 3♦', 'Five cards of one suit, not in a row.'],
    ['Straight', '10♣ 9♦ 8♠ 7♥ 6♣', 'Five cards in a row, any suits. An ace can be high (10 J Q K A) or low (A 2 3 4 5), but a straight cannot wrap around (Q K A 2 3 is not one).'],
    ['Three of a kind', '8♠ 8♥ 8♦ K♣ 3♠', 'Three cards of the same rank, plus two unrelated cards.'],
    ['Two pair', 'J♠ J♦ 4♥ 4♣ A♠', 'Two cards of one rank, two of another, plus one more card.'],
    ['One pair', '10♠ 10♥ A♦ 7♣ 2♠', 'Two cards of the same rank, plus three unrelated cards.'],
    ['High card', 'A♠ J♦ 8♣ 5♥ 3♦', 'None of the above. Your highest card plays.']
  ];
  const rankings = () => [
    p('From strongest to weakest. Each example shows the five cards that make the hand.'),
    h('div', {class:'hr'}, RANKS.map((r,i) => h('div', {class:'hrow'},
      h('div', {class:'hn'}, String(i+1)), cards(r[1]), h('div', null, b(r[0]), h('div', {class:'sub'}, r[2]))))),
    h3('Breaking ties between the same type of hand'),
    ul([
      'Compare the cards that make the hand first. A pair of kings beats a pair of tens. A full house is decided by its three of a kind first, then its pair.',
      [b('Kickers. '), 'If the main cards match, the remaining cards decide. Kings with an ace kicker beat kings with a queen kicker.'],
      'For a flush, compare the highest card, then the next highest, and so on.',
      'Sometimes the best five cards are all on the table. Then everyone still in the hand plays the board and the pot is split.'
    ])
  ];

  const game = () => [
    h3('The table'),
    ul([
      'You play against four computer players: Ada, Ben, Cleo and Dev. They are not real people. Each plays in a different way, and you are not told how. They sometimes bet without a strong hand, so a bet is not always a strong hand.',
      'Everyone starts with 1,000 chips. A computer player who runs out gets a fresh 1,000. If you run out, a button lets you restart with 1,000.',
      'Chips are play money only.'
    ]),
    h3('Blinds go up'),
    p('Blinds start at 10 and 20 and rise every 8 hands you play, counted from when you open the page: 10/20, 15/30, 25/50, 50/100, 75/150, 100/200, 150/300, then 200/400, where they stay. As blinds grow, waiting for perfect hands gets more expensive.'),
    h3('Controls'),
    ul([
      [b('Fold, Check or Call. '), 'The buttons show the exact cost. Keys: F to fold, C to check or call.'],
      [b('Bet or Raise. '), 'Use the slider or type an amount, then press Bet or Raise to (key R, or Enter in the box). Quick buttons: Min, 1/2 pot, Pot, All in.'],
      [b('Next hand. '), 'Click Deal next hand, or press N.'],
      [b('Your hand. '), 'Once the flop is out, a line under your seat tells you what you currently hold.'],
      [b('Log. '), 'The panel under the table lists every action in the hand.']
    ])
  ];

  const strategy = () => [
    p('These are starting ideas, not a guarantee. Poker has luck in every single hand. Good decisions win over many hands.'),
    h3('Be choosy before the flop'),
    ul([
      'Strong starting hands are high pairs, and an ace with a good second card (such as ace-king or ace-queen). Two high cards of the same suit are good too.',
      'Weak hands are low, unconnected cards of different suits, like 7 and 2. Folding these costs little. Calling with them is the most common beginner leak.',
      'Suited cards and cards close in rank (like 8 and 9) gain a little value, because they can make flushes and straights.'
    ]),
    h3('Position'),
    p('Acting later gives you more information. With the button you can play slightly more hands. Right after the big blind you should play fewer.'),
    h3('Pot odds'),
    p('Pot odds tell you if a call is worth it. Divide what you must pay by the size of the pot after you call.'),
    note(b('Example. '), 'The pot is 60 and an opponent bets 20, so the pot is 80. Calling costs 20 and makes the pot 100. You need to win more than 20 out of 100, or 1 time in 5, for the call to break even. If you think your chance is better than that, call.'),
    h3('Outs and the rule of 2 and 4'),
    p('An ', b('out'), ' is a card that would complete your hand. Multiply your outs by 4 on the flop (two cards still to come) or by 2 on the turn (one card to come). The result is roughly your chance, as a percentage, of getting there.'),
    ul([
      'Four cards to a flush have 9 outs, so about 36% by the river from the flop.',
      'An open-ended straight draw (four cards in a row with both ends open) has 8 outs, so about 32% from the flop.'
    ]),
    h3('Habits that help'),
    ul([
      'Do not call just because you have already put chips in. Those chips are gone. Decide on what the hand is worth now.',
      'A big bet asks for a lot. Ask what hands the bettor could have, not only what you hold.',
      'Use this game for practice: fold more weak hands, and check what the computer players showed down.'
    ])
  ];

  const site = () => [
    h3('Guests and accounts'),
    ul([
      'Guests can play and reset chips as often as they like. Guests are never ranked.',
      'Signed-in players have their chips, stats and history saved to their account, so they carry over to other devices. They can reset chips up to 5 times a day. The limit resets at midnight, US Pacific time.',
      'Running out of chips and restarting with 1,000 does not count as a reset.'
    ]),
    h3('Leaderboard'),
    p('Top 5 players for today, this week (weeks start Monday), this month and all time. A player\'s score is the most chips they held at any moment in that period. If you are not in the top 5, your own position is shown below the list. You must play at least one hand while signed in to appear.'),
    h3('XP and levels'),
    ul([
      'You earn 10 XP for every hand, 15 more for winning it, 100 for each badge, and a reward for each daily challenge. You win a hand when you finish it with more chips than you started with.',
      'Level 2 needs 30 XP, level 6 needs 750, level 11 needs 3,000, level 21 needs 12,000, level 36 needs 36,750 and level 51 needs 75,000.',
      'Titles: Beginner (levels 1 to 5), Amateur (6 to 10), Regular (11 to 20), Pro (21 to 35), Shark (36 to 50), Legend (51 and up).'
    ]),
    h3('Badges'),
    ul([
      [b('First Blood. '), 'Win your first hand.'],
      [b('Shark. '), 'Win 100 hands.'],
      [b('Millionaire. '), 'Reach 1,000,000 chips.'],
      [b('High Roller. '), 'Win a pot of 5,000 chips or more.'],
      [b('Consistent. '), 'Play on 7 days in a row.'],
      [b('Champion. '), 'Be #1 on the weekly leaderboard with at least one other ranked player.'],
      [b('Hot Streak. '), 'Win 5 hands in a row.']
    ]),
    h3('Daily challenges, history and unlocks'),
    ul([
      'Three challenges per day, the same for everyone, found under Profile. They give bonus XP.',
      'Your last 50 hands are saved under Profile, with your cards, the board, your decisions and the result.',
      'Avatars, name frames, card backs, table colors and card designs unlock by reaching a level or earning a badge. They cannot be bought.',
      'You can change your username once every 7 days.'
    ])
  ];

  const TERMS = [
    ['All in', 'Betting all your remaining chips.'],
    ['Big blind / small blind', 'The two forced bets posted before the cards are dealt.'],
    ['Board', 'The community cards in the middle.'],
    ['Bluff', 'Betting with a weak hand to make better hands fold.'],
    ['Button', 'The dealer marker. The player with it acts last after the flop.'],
    ['Draw', 'A hand that needs one more card to become strong, such as four cards to a flush.'],
    ['Flop, turn, river', 'The first three, fourth and fifth community cards.'],
    ['Hole cards', 'Your two private cards.'],
    ['Kicker', 'An extra card that decides between two otherwise equal hands.'],
    ['Nuts', 'The best possible hand given the board.'],
    ['Outs', 'Cards that would complete your hand.'],
    ['Pot odds', 'The price of a call compared with the size of the pot.'],
    ['Preflop', 'The betting round before any community cards.'],
    ['Showdown', 'When the remaining players show their cards.'],
    ['Side pot', 'A second pot for the extra chips bet after one player is all in.'],
    ['Tilt', 'Playing badly because of frustration, for example after a loss.']
  ];
  const glossary = () => [h('dl', {class:'gloss'}, TERMS.flatMap(t => [h('dt', null, t[0]), h('dd', null, t[1])]))];

  return {tabs: [['basics','Basics',basics],['betting','Betting',betting],['rankings','Hand rankings',rankings],['game','This game',game],['strategy','Strategy',strategy],['site','This site',site],['glossary','Glossary',glossary]]};
};
