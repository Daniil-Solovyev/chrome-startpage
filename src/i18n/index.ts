import { createContext, useContext } from 'react';
import { messages } from './messages';

export { messages };
export const MessagesContext = createContext(messages.ru);
export const useMessages = () => useContext(MessagesContext);
