import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { supabase } from '../supabaseClient';

interface BadgeContextType {
  eventBadgeCount: number;
  forumBadgeCount: number;
  notificationBadgeCount: number;
  refreshBadges: () => Promise<void>;
  markAllEventNotificationsAsRead: () => Promise<void>;
  markAllForumNotificationsAsRead: () => Promise<void>;
  markAllGeneralNotificationsAsRead: () => Promise<void>;
}

const BadgeContext = createContext<BadgeContextType | undefined>(undefined);

export const BadgeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [eventBadgeCount, setEventBadgeCount] = useState(0);
  const [forumBadgeCount, setForumBadgeCount] = useState(0);
  const [notificationBadgeCount, setNotificationBadgeCount] = useState(0);

  const refreshBadges = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      console.log('No user found in refreshBadges');
      return;
    }
    /*This function fetches unseen notifications from events as it looks for user_id, is read_status using select queries and event type
    * It looks for these notifications from the table called notifications in Supabase
    * the select functions select specific fields like user_id, is read_ and type
    * .eq('user_id', user.id) belongs to the logged-in user
    * .eq('is_read', false) means the notifications have not been read
    * .eq('type', 'event') means the notifications being fetched are event type only
    *setEventBadgeCount(eventNotifs ? eventNotifs.length : 0); eventNotifs is the list of rows returned,eventNotifs.length = how many unseen event notifications there are,setEventBadgeCount(...) updates the badge count state.
    *
    * */
    const { data: eventNotifs, error: eventError } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', user.id)
      .eq('is_read', false)
      .eq('type', 'event');
    if (eventError) console.log('Event badge fetch error:', eventError);
    setEventBadgeCount(eventNotifs ? eventNotifs.length : 0);

      /*This function fetches unseen notifications from forum posts as it looks for user_id, is read_status and event type
      * it looks for notifications from the notifactions table in Supabase
      * .eq('user_id', user.id) belongs to the logged-in user
    * .eq('is_read', false) means the notifications have not been read
    * .eq('type', 'post,comment') Shows notifications that are either a forum post or a comment.
    * setEventBadgeCount(eventNotifs ? eventNotifs.length : 0); eventNotifs is the list of rows returned,eventNotifs.length = how many unseen event notifications there are,setEventBadgeCount(...) updates the badge count state.
      * */
    const { data: forumNotifs, error: forumError } = await supabase
      .from('notifications')
      .select('id, type, is_read')
      .eq('user_id', user.id)
      .eq('is_read', false)
      .in('type', ['post', 'comment']);
    if (forumError) console.log('Forum badge fetch error:', forumError);
    setForumBadgeCount(forumNotifs ? forumNotifs.length : 0);

      /*This function fetches general notifications by looking for user_id,is_read,notification type
      * This function fetches unseen notifications from forum posts as it looks for user_id, is read_status and event type
      * it looks for notifications from the notifactions table in Supabase
      * .eq('user_id', user.id) belongs to the logged-in user
    * .eq('is_read', false) means the notifications have not been read
    * .eq('type', 'notification) Shows general notifications for all users
    * setEventBadgeCount(eventNotifs ? eventNotifs.length : 0); eventNotifs is the list of rows returned,eventNotifs.length = how many unseen event notifications there are,setEventBadgeCount(...) updates the badge count state.*/
    const { data: notifNotifs, error: notifError } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', user.id)
      .eq('is_read', false)
      .eq('type', 'notification');
    if (notifError) console.log('Notification badge fetch error:', notifError);
    setNotificationBadgeCount(notifNotifs ? notifNotifs.length : 0);
  }, []);

  /*ths function is used 2 clear all notifications relating to events
  * the hook useCallback ensures that the function markAllEventNotificationsAsRead is not recreated on every code rendering
  * the data is being fetched from the currently logged-in user and if no user is found then the function stops
  *data is being fetched from the notifications table and eq functions are the same
  * await referesh badges now refreshes ui as soon as the user views all the notifications
  * */
  const markAllEventNotificationsAsRead = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('type', 'event')
      .eq('is_read', false);
    await refreshBadges();
  }, [refreshBadges]);


  const markAllForumNotificationsAsRead = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .in('type', ['post', 'comment'])
      .eq('is_read', false);
    await refreshBadges();
  }, [refreshBadges]);

  // Mark all general notifications as read
  const markAllGeneralNotificationsAsRead = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('type', 'notification')
      .eq('is_read', false);
    await refreshBadges();
  }, [refreshBadges]);

  /* real time notifications are called by this function. it uses a useEffect which ensures that content or data is nade available when the component loads
   notifChannel creates a real-time channel from supabase using the table notifications. It then listens for any changes made to events in the notifications table and if any data is present then it uses the refreshBadges() to fetch latest event notifications
   then the subscribe() function now subscribes to the supabase realtime notifications service. When the subscription is finished then the channel is removed when the function stops and this ensures that there is no memory leaks and duplicate listeners if the component reloads
   * */
  useEffect(() => {
    const notifChannel = supabase.channel('public:notifications')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, payload => {
        refreshBadges();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(notifChannel);
    };
  }, []);

  return (
    <BadgeContext.Provider value={{
      eventBadgeCount,
      forumBadgeCount,
      notificationBadgeCount,
      refreshBadges,
      markAllEventNotificationsAsRead,
      markAllForumNotificationsAsRead,
      markAllGeneralNotificationsAsRead
    }}>
      {children}
    </BadgeContext.Provider>
  );
};
/* ctx is a safety check that ensures that users cannot use the badgecontext ouside the hook and then the the context object is returned*/
export const useBadgeContext = () => {
  const ctx = useContext(BadgeContext);
  if (!ctx) throw new Error('useBadgeContext must be used within a BadgeProvider');
  return ctx;
};