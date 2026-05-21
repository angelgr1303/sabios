/** `POST /user/me/display-name` body. */
export interface UpdateDisplayName {
  displayName: string;
}

export function emptyUpdateDisplayName(): UpdateDisplayName {
  return { displayName: '' };
}
