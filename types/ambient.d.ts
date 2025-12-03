// Ambient declarations for third-party modules without types to quiet TS errors
declare module 'sonner';
declare module 'next-themes';
declare module '@radix-ui/react-label';
declare module '@radix-ui/react-progress';
declare module '@radix-ui/react-separator';

// Allow importing SVGs as string (Next handles these in public but some imports may exist)
declare module '*.svg';

