/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   calc.ts                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// The launcher's calculator (spec §L5, ruling LC19). A hand-written
// recursive-descent parser, never eval/Function (lint-enforced on this
// folder): the query is untrusted text typed into a global bar.
//
// Grammar (whitespace between tokens is ignored):
//   expr    := term (("+" | "-") term)*
//   term    := unary (("*" | "/" | "%") unary)*
//   unary   := ("-" | "+") unary | power
//   power   := primary ("^" unary)?          right-associative; 2^-1 = 0.5
//   primary := number | "(" expr ")"
//   number  := digits ("." digits?)? | "." digits
// So -2^2 = -4 and % is the JS remainder (-7 % 3 = -1). "−", "×" and "÷"
// are read as "-", "*" and "/".
//
// Input over MAX_CALC_LENGTH characters, or nesting (parentheses, signs and
// exponents) over MAX_CALC_DEPTH, is refused, so the recursion is bounded.

export const MAX_CALC_LENGTH = 128;
export const MAX_CALC_DEPTH = 32;
const SIGNIFICANT_DIGITS = 12;

export interface CalcResult {
  readonly value: number;
  readonly text: string;
}

const OPERATOR = /[-+*/%^()−×÷]/;
const ALIASES: Readonly<Record<string, string>> = { "−": "-", "×": "*", "÷": "/" };

class Refused extends Error {}

class Parser {
  private readonly src: string;
  private at = 0;
  private depth = 0;

  constructor(src: string) {
    this.src = src;
  }

  parse(): number {
    const value = this.expr();
    this.skipSpace();
    if (this.at !== this.src.length) throw new Refused("trailing input");
    return value;
  }

  private expr(): number {
    let value = this.term();
    for (let op = this.peekOf("+-"); op; op = this.peekOf("+-")) {
      this.at += 1;
      const right = this.term();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }

  private term(): number {
    let value = this.unary();
    for (let op = this.peekOf("*/%"); op; op = this.peekOf("*/%")) {
      this.at += 1;
      const right = this.unary();
      if (op === "*") value *= right;
      else if (op === "/") value /= right;
      else value %= right;
    }
    return value;
  }

  private unary(): number {
    const sign = this.peekOf("+-");
    if (!sign) return this.power();
    this.at += 1;
    const value = this.nested(() => this.unary());
    return sign === "-" ? -value : value;
  }

  private power(): number {
    const base = this.primary();
    if (!this.peekOf("^")) return base;
    this.at += 1;
    return base ** this.nested(() => this.unary());
  }

  private primary(): number {
    if (!this.peekOf("(")) return this.number();
    this.at += 1;
    const value = this.nested(() => this.expr());
    if (!this.peekOf(")")) throw new Refused("unclosed parenthesis");
    this.at += 1;
    return value;
  }

  private number(): number {
    this.skipSpace();
    const match = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(this.src.slice(this.at));
    if (!match) throw new Refused("number expected");
    this.at += match[0].length;
    return Number(match[0]);
  }

  private nested(parse: () => number): number {
    this.depth += 1;
    if (this.depth > MAX_CALC_DEPTH) throw new Refused("too deep");
    const value = parse();
    this.depth -= 1;
    return value;
  }

  private peekOf(chars: string): string | null {
    this.skipSpace();
    const ch = this.src[this.at];
    return ch !== undefined && chars.includes(ch) ? ch : null;
  }

  private skipSpace(): void {
    while (this.src[this.at] === " " || this.src[this.at] === "\t") this.at += 1;
  }
}

function formatResult(value: number): string {
  const precise = value.toPrecision(SIGNIFICANT_DIGITS);
  if (precise.includes("e")) return precise.replace(/\.?0+e/, "e");
  return String(Number(precise));
}

/** The result of `query` read as arithmetic, or null when it is not one. */
export function calculate(query: string): CalcResult | null {
  const trimmed = query.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_CALC_LENGTH) return null;
  if (!OPERATOR.test(trimmed)) return null;
  const src = trimmed.replace(/[−×÷]/g, (ch) => ALIASES[ch] ?? ch);
  let value: number;
  try {
    value = new Parser(src).parse();
  } catch (error) {
    if (error instanceof Refused) return null;
    throw error;
  }
  if (!Number.isFinite(value)) return null;
  const text = formatResult(value);
  return { value: Number(text), text };
}
