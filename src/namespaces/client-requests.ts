import type { BoardClient, FetchOptions } from '../client';
import type {
  AnswerClientRequestBody,
  ClientRequestPreview,
  PreviewClientRequestBody,
} from '../types/client-requests';

export function clientRequestsNamespace(client: BoardClient) {
  return {
    /**
     * Look up a recruitment agency's request to post jobs for a company by
     * the `token` in the email sent to the company's contact. Use it to
     * render the page where they confirm or decline. Unknown tokens throw
     * `client_request_not_found` (404).
     *
     * @example
     * const request = await board.clientRequests.preview({ token });
     */
    preview(body: PreviewClientRequestBody, options?: FetchOptions) {
      return client.fetch<ClientRequestPreview>('/client-requests/preview', {
        ...options,
        method: 'POST',
        body,
      });
    },
    /**
     * The company's contact confirms or declines the request; holding the
     * link is the proof, so no sign-in is needed. Returns the request as it
     * now stands; one already decided comes back unchanged.
     *
     * @example
     * await board.clientRequests.answer({ token, answer: 'confirm' });
     */
    answer(body: AnswerClientRequestBody, options?: FetchOptions) {
      return client.fetch<ClientRequestPreview>('/client-requests/answer', {
        ...options,
        method: 'POST',
        body,
      });
    },
  };
}
