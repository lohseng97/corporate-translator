export type Direction = 'corporate_to_human' | 'human_to_corporate';
export type Personality = 'professional' | 'brutally_honest' | 'sarcastic' | 'gen_z' | 'passive_aggressive' | 'office_gossip';

export interface User {
  id: number;
  email: string;
  display_name: string;
  job_title: string | null;
  bio: string | null;
  avatar_color: string;
  created_at: string;
}

export interface Translation {
  id: number;
  direction: Direction;
  personality: Personality | null;
  intensity: number | null;
  input_text: string;
  translated_text: string;
  explanation: string;
  hidden_meaning: string | null;
  category: string | null;
  humour_rating: number | null;
  jargon_score: number | null;
  is_favourite: boolean;
  created_at: string;
  details: {
    jargon_terms?: { term: string; meaning: string }[];
    buzzwords?: string[];
    alternatives?: { intensity: number; text: string }[];
    detection?: Detection;
    seed?: boolean;
  };
}

export interface Detection {
  is_corporate: boolean;
  jargon_score: number;
  suggested_direction: Direction;
  detected_terms: string[];
  reason: string;
}

export interface Phrase {
  id: number;
  phrase: string;
  plain_english: string;
  explanation: string;
  category: string;
  example_usage: string;
  humour_rating: number;
  is_community: boolean;
  ai_generated: boolean;
  created_at: string;
  updated_at: string;
  score: number;
  upvotes: number;
  downvotes: number;
  my_vote: number;
  is_mine: boolean;
  author: { id: number; display_name: string; avatar_color: string } | null;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

export interface Daily {
  id: number;
  day: string;
  phrase_id: number | null;
  phrase: string;
  translation: string;
  explanation: string;
  category: string;
  humour_rating: number;
  source: 'ai' | 'dictionary';
}

export interface Contributor {
  id: number;
  display_name: string;
  avatar_color: string;
  job_title: string | null;
  phrases: number;
  votes_received: number;
  points: number;
  rank?: string;
}

export interface SemanticResult {
  interpreted_intent: string;
  matches: { relevance: number; why: string; phrase: Phrase }[];
  suggestions: { phrase: string; plain_english: string }[];
}

export interface XraySpan {
  start: number;
  end: number;
  source: 'dictionary' | 'ai';
  term: string;
  plain_english: string;
  explanation: string | null;
  category: string | null;
  phrase_id: number | null;
}

export type XrayAi = { status: 'used' } | { status: 'skipped' } | { status: 'unavailable'; code: string; message: string; retryable: boolean };

export interface XrayResult {
  text: string;
  spans: XraySpan[];
  jargon_score: number;
  word_count: number;
  ai: XrayAi;
}
