"use client";

import { Button } from "@skateshop/ui/components/button";
import { Input } from "@skateshop/ui/components/input";
import { Calculator } from "lucide-react";
import { useState } from "react";

import {
  calculateShippingQuote,
  type ShippingSpeed,
} from "@/lib/rates";

const speeds: { value: ShippingSpeed; label: string }[] = [
  { value: "standard", label: "Standard" },
  { value: "express", label: "Express" },
  { value: "overnight", label: "Overnight" },
];

export function RateCalculator() {
  const [weight, setWeight] = useState("2");
  const [destination, setDestination] = useState("Sydney, NSW");
  const [speed, setSpeed] = useState<ShippingSpeed>("express");

  const parsedWeight = Number(weight);
  const validWeight =
    Number.isFinite(parsedWeight) && parsedWeight > 0 && parsedWeight <= 50
      ? parsedWeight
      : 1;

  const quote = calculateShippingQuote({
    weightKg: validWeight,
    destination: destination.trim() || "Sydney, NSW",
    speed,
  });

  return (
    <div className="rounded-2xl border bg-card p-6">
      <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        <Calculator className="size-4" />
        Shipping Rate Calculator
      </div>
      <h2 className="mt-2 text-xl font-semibold">
        Estimate Rich Logistics delivery
      </h2>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="calc-weight"
            className="text-xs font-medium text-muted-foreground"
          >
            Weight (kg, max 50)
          </label>
          <Input
            id="calc-weight"
            type="number"
            min="0.1"
            max="50"
            step="0.5"
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
            className="mt-1.5"
          />
        </div>

        <div>
          <label
            htmlFor="calc-destination"
            className="text-xs font-medium text-muted-foreground"
          >
            Destination
          </label>
          <Input
            id="calc-destination"
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
            placeholder="e.g. Sydney, NSW or Tokyo"
            className="mt-1.5"
          />
        </div>

        <div>
          <span className="text-xs font-medium text-muted-foreground">
            Delivery speed
          </span>
          <div className="mt-1.5 flex gap-1.5">
            {speeds.map((option) => (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={speed === option.value ? "default" : "outline"}
                onClick={() => setSpeed(option.value)}
                className="flex-1"
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-muted/40 p-4">
        <div>
          <p className="text-xs text-muted-foreground">
            {quote.carrier} · {quote.zone}
          </p>
          <p className="mt-0.5 text-2xl font-semibold">{quote.estimatedPrice}</p>
          {quote.note ? (
            <p className="mt-1 text-xs text-muted-foreground">{quote.note}</p>
          ) : null}
        </div>
        <div className="text-end">
          <p className="text-xs text-muted-foreground">Estimated arrival</p>
          <p className="mt-0.5 text-sm font-medium">{quote.estimatedDelivery}</p>
        </div>
      </div>
    </div>
  );
}
