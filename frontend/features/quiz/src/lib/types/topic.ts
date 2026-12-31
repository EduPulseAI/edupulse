/**
 * [get-topics]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:17 pm
 */

export type GetTopicsRequest = {
  /** From 0 */
  page?: number;
  /** 10 when left out */
  size?: number;
};
export type GetTopicsResponse = {
  content: Topic[];
  page: { size: number; number: number; totalElements: number; totalPages: number };
};

/**
 * [topic]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:17 pm
 */
export interface Topic {
  id: string;
  skill: string;
  /** Question bank tags the topic draws from */
  tagLabels: string[];
  tagMode: 'ANY' | 'ALL';
}
