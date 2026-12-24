import { _patcherDelaySymbol, after } from "@api/patcher";
import { logger } from "@lib/utils/logger";

type Callback = (args: any[], ret: any) => unknown;

/** Like `after`, but leaves Discord's own output when the callback fails, as an error would take down the whole screen */
export function safeAfter(name: string, parent: any, callback: Callback): () => void {
    return after(name, parent, (args, ret) => {
        try {
            return callback(args, ret);
        } catch (e) {
            logger.error(`Failed to change the output of ${name}.`, e);
        }
    });
}

/**
 * Patches a component exported by a module, whether it's a plain function, or wrapped by memo or forwardRef.
 * This differs between versions of Discord.
 */
export function afterComponent(name: string, lazyModule: any, callback: Callback): () => void {
    const patch = (module: any) => {
        const component = module[name];
        if (typeof component?.type === "function") return safeAfter("type", component, callback);
        if (typeof component?.render === "function") return safeAfter("render", component, callback);
        return safeAfter(name, module, callback);
    };

    const delay = lazyModule[_patcherDelaySymbol];
    if (typeof delay !== "function") return patch(lazyModule);

    let cancelled = false;
    let unpatch = () => { cancelled = true; };
    let isLoading = false;
    delay((module: any) => {
        if (cancelled) return;
        try {
            unpatch = patch(module);
        } catch (e) {
            // An error while Discord loads the module would break it for good
            if (!isLoading) throw e;
            logger.error(`Failed to patch ${name}.`, e);
        }
    });
    isLoading = true;
    return () => unpatch();
}
