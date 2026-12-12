import { BaseContextProvider } from "..";
import {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  FetchFunction,
} from "../..";
/**
 * Web search went through a hosted service run by Continue, which has shut
 * down (it answers 404). No other backend is configured, so searching fails
 * with a clear message instead of a confusing HTTP error.
 */
export const WEB_SEARCH_UNAVAILABLE =
  "Web search is unavailable: the hosted search service it used has shut down.";

export const fetchSearchResults = async (
  _query: string,
  _n: number,
  _fetchFn: FetchFunction,
): Promise<ContextItem[]> => {
  throw new Error(WEB_SEARCH_UNAVAILABLE);
};

export default class WebContextProvider extends BaseContextProvider {
  private static DEFAULT_N = 6;

  static description: ContextProviderDescription = {
    title: "web",
    displayTitle: "Web",
    description:
      "Search the web (unavailable: the search service has shut down)",
    type: "normal",
    renderInlineAs: "",
  };

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    return await fetchSearchResults(
      extras.fullInput,
      this.options.n ?? WebContextProvider.DEFAULT_N,
      extras.fetch,
    );
  }
}
