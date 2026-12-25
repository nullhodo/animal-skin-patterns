import { useAtomValue } from "jotai";
import { LayersIcon, MaximizeIcon, ShapesIcon } from "lucide-react";
import type React from "react";
import { SLIDER_GROUPS, getActiveSliders } from "../../constants/sliders";
import type { SketchController } from "../../hooks/useSketchController";
import { sketchParametersAtom } from "../../state/sketchStore";
import { RangeSlider } from "../ui/RangeSlider";
import { Section } from "../ui/Section";

interface Props {
  controller: SketchController;
}

const GROUP_ICONS = {
  overall: MaximizeIcon,
  shape: ShapesIcon,
  surface: LayersIcon,
};

/** 今の動物で効果があるスライダーを、分類ごとに並べる */
export const ParameterSections: React.FC<Props> = ({ controller }) => {
  const parameters = useAtomValue(sketchParametersAtom);
  const sliders = getActiveSliders(parameters.animalType);

  return SLIDER_GROUPS.map(({ group, label: groupLabel }) => {
    const Icon = GROUP_ICONS[group];
    return (
      <Section
        key={group}
        icon={<Icon className="w-4 h-4 text-gray-700" />}
        title={groupLabel}
      >
        <div className="space-y-2">
          {sliders
            .filter((slider) => slider.group === group)
            .map(({ key, label, min, max, step, tooltip, format }) => (
              <RangeSlider
                key={key}
                label={label}
                value={parameters[key]}
                display={format?.(parameters[key])}
                min={min}
                max={max}
                step={step}
                tooltip={tooltip}
                onChange={(value) => controller.setNumber(key, value)}
              />
            ))}
        </div>
      </Section>
    );
  });
};
