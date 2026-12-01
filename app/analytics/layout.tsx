import { AnalyticsTabs } from "@/components/analytics/AnalyticsTabs";
import { PageTitle } from "@/components/PageTitle";

export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  return <><PageTitle>Analytics</PageTitle><AnalyticsTabs>{children}</AnalyticsTabs></>;
}
