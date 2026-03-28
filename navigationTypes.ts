// navigationTypes.ts
// Central place for navigation types to avoid circular dependencies

export type RootStackParamList = {
  Home: undefined;
  Map: undefined;
  SignIn: undefined;
  SignUp: undefined;
  Dashboard: undefined;
  Forum: { scan?: { image_url: string; analysis_result: any; created_at: string; notes: string } } | undefined;
  Events: undefined;
  Profile: undefined;
  Verification: undefined;
  Notification: undefined;
  News: undefined;
  Trees: undefined;
  Result: {
    vegetation: number;
    green: number;
    fertility: number;
    recommendation?: string;
    reason?: string;
  };
  ForumPosts: { posts: any[]; forumCount: number };
  ForumComments: { comments: any[] };
  HelpAbout: undefined;
  Admin: undefined;
  GreenGuardian: undefined;
  ImageRecognition: undefined;
  LiveAnalysis: undefined;
  PasswordReset: undefined;
  PasswordResetConfirmation: undefined;
  ForgotPassword: undefined;
  VerifyResetCode: { phoneNumber: string };
  Reports: { prefillType?: string; prefillContent?: { id: string; title: string; created_by_username?: string } } | undefined;
  Scans: undefined;
  EventDetails: { event: any };
  Loading: undefined;
  CompareScans: { scans: any[] };
  WebViewScreen: { url: string };
  FAQ: undefined;
  MultiLayerAnalysis: { analysis: any };
  VisualizationGallery: undefined;
  VisualizationDetail: { visualization: any };
};
