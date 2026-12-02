import React from 'react';
import {Composition} from 'remotion';
import {BridgeShort} from './videos/bridge/Bridge';
import {TOTAL} from './videos/bridge/story';
import {KhufuShort} from './videos/khufu/Khufu';
import {TOTAL as KHUFU_TOTAL} from './videos/khufu/story';

export const RemotionRoot: React.FC = () => {
	return (
		<>
			<Composition
				id="BridgeShort"
				component={BridgeShort}
				durationInFrames={TOTAL}
				fps={30}
				width={1080}
				height={1920}
			/>
			<Composition
				id="KhufuShort"
				component={KhufuShort}
				durationInFrames={KHUFU_TOTAL}
				fps={30}
				width={1080}
				height={1920}
			/>
		</>
	);
};
