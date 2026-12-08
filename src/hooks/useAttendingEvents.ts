import { useCallback, useMemo } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { useSelector } from 'react-redux';
import { RootState } from '../store/store';
import { GET_CURRENT_USER } from '../components/graphql/queries';
import { SET_EVENT_ATTENDANCE } from '../components/graphql/mutations';

/**
 * The signed-in user's "I'm going" events. Reads `me.attendingEvents` and
 * toggles it optimistically, so every page showing attendance updates at once.
 */
export function useAttendingEvents() {
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  const { data } = useQuery(GET_CURRENT_USER, { skip: !isLoggedIn });
  const [setAttendance, { loading: saving }] = useMutation(SET_EVENT_ATTENDANCE);

  const userId: string | undefined = data?.me?.id;
  const ids: string[] = useMemo(
    () => (isLoggedIn ? data?.me?.attendingEvents ?? [] : []),
    [isLoggedIn, data],
  );
  const attendingIds = useMemo(() => new Set(ids), [ids]);

  const toggleAttending = useCallback(
    (eventId: string) => {
      if (!userId) return Promise.resolve();
      const attending = !attendingIds.has(eventId);
      const next = attending ? [...ids, eventId] : ids.filter((id) => id !== eventId);
      return setAttendance({
        variables: { eventId, attending },
        optimisticResponse: {
          setEventAttendance: { __typename: 'UserType', id: userId, attendingEvents: next },
        },
      }).then(() => undefined);
    },
    [userId, ids, attendingIds, setAttendance],
  );

  return { isLoggedIn, attendingIds, toggleAttending, saving };
}
