import { BaseContextProvider } from "..";
import {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
} from "../..";
import { searchWeb } from "../../util/webSearch";

export default class WebContextProvider extends BaseContextProvider {
  private static DEFAULT_N = 6;

  static description: ContextProviderDescription = {
    title: "web",
    displayTitle: "Web",
    description: "Search the web",
    type: "normal",
    renderInlineAs: "",
  };

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    return await searchWeb(
      extras.config.webSearch,
      extras.fullInput,
      extras.fetch,
      { maxResults: this.options.n ?? WebContextProvider.DEFAULT_N },
    );
  }
}
