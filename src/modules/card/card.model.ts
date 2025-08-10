export class Card {
  constructor(
    readonly id: number,
    readonly value: number,
    readonly color: 'RED' | 'YELLOW' | 'GREEN' | 'BLUE' | null = null,
  ) {}
}
