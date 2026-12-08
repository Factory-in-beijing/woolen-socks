import { useCallback, useState } from "react";
import type { ComponentRef, RefObject } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from "react-native";
import { useCourseOffer } from "@/data/courseOffer";
import { formatGel } from "@/lib/money";

type ScrollViewInstance = ComponentRef<typeof ScrollView>;

/** How close (px) to the bottom counts as "payment is in view" and hides the scroll hint. */
const NEAR_END_PX = 160;

/**
 * The screen owns the ScrollView ref and passes it in: a ref returned inside the view-model object would make every
 * field of it look like a ref read during render, which the React Compiler cannot optimise.
 */
export function useGetCourseViewModel(scrollRef: RefObject<ScrollViewInstance | null>) {
  const offer = useCourseOffer();
  const [atEnd, setAtEnd] = useState(false);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
    setAtEnd(contentOffset.y + layoutMeasurement.height >= contentSize.height - NEAR_END_PX);
  }, []);

  const scrollToPayment = useCallback(
    () => scrollRef.current?.scrollToEnd({ animated: true }),
    [scrollRef],
  );

  return {
    scrollToPayment,
    price: formatGel(offer.price),
    hintOpacity: atEnd ? 0 : 1,
    hintOffsetY: atEnd ? 12 : 0,
    hintTouchable: !atEnd,
    onScroll,
  };
}
