"use client";
/**
 * A canvas with a Chart.js 4.4.1 chart (the version the original loaded from the CDN).
 * Like the original, the chart is destroyed and created again whenever `rebuildKey` changes.
 */
import Chart, { type ChartConfiguration } from "chart.js/auto";
import { useEffect, useRef } from "react";

interface Props {
  id: string;
  /** Called when the chart is (re)built. */
  config: () => ChartConfiguration;
  rebuildKey: string;
}

export default function ChartCanvas({ id, config, rebuildKey }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const configRef = useRef(config);
  configRef.current = config;

  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const chart = new Chart(ctx, configRef.current());
    return () => chart.destroy();
  }, [rebuildKey]);

  return <canvas id={id} ref={ref} />;
}
