import type { ComponentType, SVGProps } from "react";
import * as iconModule from "../../icons";

const icons = Object.entries(iconModule).filter(
  ([, Icon]) => typeof Icon === "function" || typeof Icon === "object"
);

export default function IconsGallery() {
  return (
    <div className="p-6">
      <h1 className="mb-6 text-xl font-semibold text-black">Icons</h1>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {icons.map(([name, Icon]) => {
          const IconComponent = Icon as ComponentType<SVGProps<SVGSVGElement>>;
          return (
            <div
              key={name}
              className="flex flex-col items-center gap-2 rounded-lg border border-gray-200 bg-white p-4 text-black [&_svg]:h-8 [&_svg]:w-8 [&_svg_*]:fill-black"
            >
              <IconComponent />
              <span className="break-all text-center text-xs text-black">{name}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
