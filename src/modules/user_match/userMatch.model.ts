import { Round } from '../round/round.model'; // ajuste o caminho conforme sua estrutura

export class UserMatch {
  id: number;
  user_id: string;
  match_id: string;
  owner: boolean;
  spoke_uno: boolean;
  rounds: Round[];

  constructor(
    id: number,
    user_id: string,
    match_id: string,
    owner: boolean,
    spoke_uno: boolean,
    rounds: Round[],
  ) {
    this.id = id;
    this.user_id = user_id;
    this.match_id = match_id;
    this.owner = owner;
    this.spoke_uno = spoke_uno;
    this.rounds = rounds;
  }
}
