import React, { useContext, useLayoutEffect, useRef, useState } from "react";
import { shallowEqual } from "./shallowEqual";
import deepGet from "./deepGet";

export type InstanceType<T> = T extends abstract new (...args: any) => infer R
  ? R
  : never;

export class BaseStore {
  _update?: () => void;

  static _current?: BaseStore;

  static _isBaseStore = true;

  // 清空的时机不好确认，目前需要手动清空
  static clear() {
    this._current = undefined;
  }

  StoreContext = React.createContext({
    store: this as BaseStore,
    fns: new Set<() => void>(),
  });

  setState<K extends keyof this>(state?: { [k in K]: this[k] }) {
    if (state) {
      Object.assign(this, state);
    }
    this._update?.();
  }
}

type BaseStoreCls = typeof BaseStore;

/**
 *
 * @param store 数据源，不追踪其变化，在首次初始化就需要赋值
 *
 * @example
 *
 * <StoreProvider store={UserStore}></StoreProvider>
 *
 * 或者
 *
 * const userStore = new UserStore();
 *
 * <StoreProvider store={userStore}></StoreProvider>
 *
 * @returns
 */
export function StoreProvider<T extends BaseStore | Function>({
  store,
  children,
}: {
  store: T | (() => T);
  children: React.ReactNode;
}) {
  // store 只会在初始化时执行一次，后面新生成的store是无效的
  const [finalStore] = useState<BaseStore>(() => {
    let _store: BaseStore;
    if (store instanceof BaseStore) {
      _store = store;
    } else if ((store as any)._isBaseStore) {
      _store = new (store as any)();
      (_store.constructor as BaseStoreCls)._current = _store;
    } else {
      _store = store();
    }

    return _store;
  });

  const [value] = useState(() => ({
    store: finalStore,
    fns: new Set<() => void>(),
  }));

  const { StoreContext } = finalStore;

  finalStore._update = () => {
    value.fns.forEach((fn) => fn());
  };

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

/**
 *
 * @param baseStore 数据源，不追踪其变化，在首次初始化就需要赋值
 * @example
 *
 * useStore(UserStore)
 *
 * 或者
 *
 * useStore(() => new UserStore())
 *
 * 或者
 *
 * const userStore = new UserStore();
 *
 * useStore(userStore)
 *
 * @returns
 */
export function useStore<T extends BaseStore | Function>(
  baseStore: T | (() => T),
  deps?: Array<string | string[]>
) {
  // store 只会在初始化时执行一次，后面新生成的store是无效的
  const [tmpStore] = useState(() => {
    let _store: BaseStore;
    if (baseStore instanceof BaseStore) {
      _store = baseStore;
    } else if ((baseStore as any)._isBaseStore) {
      const BS = baseStore as BaseStoreCls;
      _store = BS._current ?? new BS();
    } else {
      _store = baseStore();
    }
    return _store;
  });

  const { store, fns } = useContext(tmpStore.StoreContext);

  const getDepVals = () => deps?.map((key) => deepGet(store, key));

  const ref = useRef<any>();
  const [state, dispatch] = useState(getDepVals);
  ref.current = state;

  useLayoutEffect(() => {
    const fn = () => {
      if (deps) {
        const newVal = getDepVals();
        const old = ref.current;
        if (!shallowEqual(newVal, old)) {
          dispatch(newVal);
        }
      } else {
        dispatch([]);
      }
    };
    fns.add(fn);
    return () => {
      fns.delete(fn);
    };
  }, deps ?? []);

  return store as Exclude<T, Function> | InstanceType<T>;
}

type ClassItSelf<T> = new () => T;

export function withStore<
  P,
  S extends ClassItSelf<BaseStore> | BaseStore | Function
>(Cpt: React.FC<P>, store: S) {
  return (props: P) => {
    return (
      <StoreProvider store={store}>
        <Cpt {...(props as any)} />
      </StoreProvider>
    );
  };
}
