import type { PostMeta } from '../types';
import { POST_BODY, POST_INDEX, POST_ORDER as ORDER } from './posts.index.generated';

/* Posts are generated at build time from content/posts/*.md and any configured
   remote SOURCES. To add a post: drop a markdown file in content/posts/ and run
   `npm run posts` (auto-runs on dev/build).
   The site imports only this index. A post's body is a separate module that the
   reader loads when the post is opened, so no page ships HTML it does not show. */

export const POSTS: Record<string, PostMeta> = POST_INDEX;
export const POST_ORDER: string[] = ORDER;
export const hasPosts = (): boolean => POST_ORDER.length > 0;

/** The rendered, sanitised body of one post. */
export const loadPostBody = (slug: string): Promise<string> => {
  const load = POST_BODY[slug];
  return load ? load().then((m) => m.default) : Promise.reject(new Error(`no post body for ${slug}`));
};
