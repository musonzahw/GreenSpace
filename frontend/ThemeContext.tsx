import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Appearance } from 'react-native';
import { DefaultTheme as NavigationDefaultTheme, DarkTheme as NavigationDarkTheme } from '@react-navigation/native';

const lightTheme = {
  ...NavigationDefaultTheme,
  mode: 'light',
  background: '#FFFFFF',
  card: '#F5F5F5',
  text: '#222222',
  primary: '#388e3c',
  secondary: '#81c784',
  border: '#E0E0E0',
  tabBar: '#F5F5F5',
  dark: false,
  colors: {
    ...NavigationDefaultTheme.colors,
    primary: '#388e3c',
    background: '#FFFFFF',
    card: '#F5F5F5',
    text: '#222222',
    border: '#E0E0E0',
    notification: '#388e3c',
  },
};

const darkTheme = {
  ...NavigationDarkTheme,
  mode: 'dark',
  background: '#181818',
  card: '#232323',
  text: '#F5F5F5',
  primary: '#66bb6a',
  secondary: '#388e3c',
  border: '#333333',
  tabBar: '#232323',
  dark: true,
  colors: {
    ...NavigationDarkTheme.colors,
    primary: '#66bb6a',
    background: '#181818',
    card: '#232323',
    text: '#F5F5F5',
    border: '#333333',
    notification: '#66bb6a',
  },
};

export const ThemeContext = createContext({
  theme: lightTheme, // add theme to context default
  isDarkMode: false,
  toggleTheme: () => {},
});

export const useTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const colorScheme = Appearance.getColorScheme();
  const [theme, setTheme] = useState(colorScheme === 'dark' ? darkTheme : lightTheme);
  const [isDarkMode, setIsDarkMode] = useState(colorScheme === 'dark');

  const toggleTheme = () => {
    setTheme((prev) => (prev.mode === 'light' ? darkTheme : lightTheme));
    setIsDarkMode((prev) => !prev);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, isDarkMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

// If ThemeContext is not defined, update it in ThemeContext.tsx as follows:
//
// import React, { createContext, useState } from 'react';
// export const ThemeContext = createContext({
//   isDarkMode: false,
//   toggleTheme: () => {},
// });
//
// export const ThemeProvider = ({ children }) => {
//   const [isDarkMode, setIsDarkMode] = useState(false);
//   const toggleTheme = () => setIsDarkMode((prev) => !prev);
//   return (
//     <ThemeContext.Provider value={{ isDarkMode, toggleTheme }}>
//       {children}
//     </ThemeContext.Provider>
//   );
// };
//
// Then wrap your app in <ThemeProvider> in App.tsx.
