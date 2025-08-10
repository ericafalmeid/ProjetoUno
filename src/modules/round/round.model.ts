export class Round {
  id: number;
  user_match_id: number;
  hand: number[];
  score: number;
  round: number;
  created_at: Date;
  updated_at: Date;

  constructor(
    id: number,
    user_match_id: number,
    hand: number[],
    score: number,
    created_at: Date,
    updated_at: Date,
    round: number,
  ) {
    this.id = id;
    this.user_match_id = user_match_id;
    this.hand = hand;
    this.score = score;
    this.created_at = created_at;
    this.updated_at = updated_at;
    this.round = round;
  }
}
