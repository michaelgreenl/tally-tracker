import { ClientUser } from './models';
import { ClientCounter, ClientCounterChange } from './models';

export type ApiResponse<T> =
    | {
          success: true;
          message?: string;
          data?: T;
      }
    | {
          success: false;
          message: string;
          data?: never;
      };

export type AuthResponse = ApiResponse<{
    user?: ClientUser;
    accessToken?: string;
    refreshToken?: string;
}>;

export type GoogleAuthResponse = AuthResponse & { code?: 'GOOGLE_LINK_REQUIRED' };

export type SignInMethods = { google: boolean; apple: boolean };

export type CounterResponse = ApiResponse<{
    counter?: ClientCounter;
    counters?: Array<ClientCounter>;
}>;

export type CounterChangesResponse = ApiResponse<{
    // The changes in the time range of the request, the earliest first.
    changes: ClientCounterChange[];
    // In a shared counter: the name of each member who made a change in the range, by user id.
    // The name is null for an account with no username.
    usernames?: Record<string, string | null>;
    // The count before the first change in the range. Null for a counter that resets:
    // its count starts at zero in each period. For a counter whose reset rule went away,
    // it is the count at its period start when that start is in the range.
    countBefore: number | null;
    // The range has more changes than one answer sends. The next request has the time of the last change as
    // `from` and its ID as `after`.
    more?: true;
}>;
