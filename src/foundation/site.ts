/** Words and addresses that more than one page of the site uses. */

/** Shown on every teacher-made lesson and on its results. */
export const TEACHER_MADE_LINE = "Made by a teacher with this site's lesson builder. Not part of the course.";

/** Full address of the site's home, used to build links that are shared. */
export function siteRoot(): string {
  return new URL(import.meta.env.BASE_URL, location.origin).href;
}
