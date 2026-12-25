import type { Post } from '@/core/post';
import type { SignalResult } from '@/core/scoring/types';

export type ModelState = 'idle' | 'downloading' | 'ready' | 'failed';

export interface ModelStatus {
  state: ModelState;
  progress: number;
  error: string | null;
}

export type ExtensionMessage =
  | { type: 'selftest-result'; ok: boolean; failedSelectorIds: readonly string[] }
  | { type: 'offscreen-ready' }
  | { type: 'get-selftest-state'; tabId?: number }
  | {
      type: 'score-batch-request';
      requestId: string;
      posts: readonly Post[];
      simulateModelFailure?: boolean;
      textPatternEnabled?: boolean;
      fixtureTextPatternMax?: boolean;
      // Test-build-only: when the models also fail, fabricate deterministic embeddings from post text
      // so SF-219's corpus and cosine path can be exercised end to end without any model download.
      fixtureEmbeddings?: boolean;
      // Test-build-only: run the real credential reader without waiting for any model download.
      fixtureProvenance?: boolean;
    }
  | {
      type: 'score-batch-response';
      requestId: string;
      results: readonly {
        postId: string;
        signals: readonly SignalResult[];
        // SF-219: the post embedding computed by the embedder, already produced for the taste layer.
        // Empty when the embedder was unavailable. Empty array, never a sparse or partial vector.
        embedding: readonly number[];
      }[];
    }
  | { type: 'embed-request'; requestId: string; text: string }
  | { type: 'embed-response'; requestId: string; vector: readonly number[] | null }
  | { type: 'downvote-complete'; postId: string; ok: boolean }
  | { type: 'model-status-request' }
  | { type: 'model-status'; status: ModelStatus }
  | { type: 'model-retry' }
  | { type: 'text-pattern-download' }
  | { type: 'text-pattern-download-complete'; ok: boolean }
  | { type: 'downvote-post'; postId: string; text: string }
  | { type: 'wrong-call'; postId: string; firedLayerIds: readonly string[] }
  | {
      type: 'record-stats-batch';
      entries: readonly { hidden: boolean; reasons: readonly string[] }[];
    }
  | { type: 'record-wrong-call'; reasonIds: readonly string[] }
  // Broadcast by the offscreen host once per loaded pipeline instance. Content re-scores posts
  // that were scored before this model was available; `epoch` makes each announcement unique.
  | { type: 'model-ready'; model: 'base' | 'text-pattern'; epoch: string };

const messageTypes = [
  'selftest-result',
  'offscreen-ready',
  'get-selftest-state',
  'score-batch-request',
  'score-batch-response',
  'embed-request',
  'embed-response',
  'downvote-complete',
  'model-status-request',
  'model-status',
  'model-retry',
  'text-pattern-download',
  'text-pattern-download-complete',
  'downvote-post',
  'wrong-call',
  'record-stats-batch',
  'record-wrong-call',
  'model-ready',
] as const;

export function isExtensionMessage(value: unknown): value is ExtensionMessage {
  if (typeof value !== 'object' || value === null || !('type' in value)) return false;
  const type = value.type;
  return typeof type === 'string' && messageTypes.includes(type as (typeof messageTypes)[number]);
}
