// src/context/AnimationContext.tsx
import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Animated, Easing } from 'react-native';

interface AnimationContextType {
  count: number;
  rotation: Animated.Value;
}

const AnimationContext = createContext<AnimationContextType | undefined>(undefined);

export function AnimationProvider({ children }: { children: React.ReactNode }) {
  const [count, setCount] = useState(1);
  const rotation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timer = setInterval(() => {
      setCount((prev) => prev + 1);
    }, 1000);

    Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 3000, // Duración de la vuelta completa del óvalo
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();

    return () => clearInterval(timer);
  }, [rotation]);

  return (
    <AnimationContext.Provider value={{ count, rotation }}>
      {children}
    </AnimationContext.Provider>
  );
}

export function useAnimation() {
  const context = useContext(AnimationContext);
  if (!context) throw new Error('useAnimation debe usarse dentro de un AnimationProvider');
  return context;
}