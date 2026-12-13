// 공통 1인용 / PC 2인용 키보드 조작 표준 유틸리티
// 1인용: 스마트폰 터치(드래그) + PC 마우스 클릭 + 방향키 / 스페이스바
// PC 2인용:
//   - 1P (왼쪽): 이동 W(위), X(아래), A(왼쪽), D(오른쪽) / 주력 액션 왼쪽 Shift
//   - 2P (오른쪽): 이동 숫자패드 8(위), 2(아래), 4(왼쪽), 6(오른쪽) / 주력 액션 오른쪽 Shift 또는 Enter

export function isTypingTarget(target) {
    if (!target) return false;
    const tag = (target.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(target.isContentEditable);
}

/**
 * 키보드 이벤트를 표준 게임 액션으로 변환합니다.
 * @param {KeyboardEvent} e
 * @param {'1p' | '2p'} mode
 * @returns {{ player: 1 | 2, type: 'move' | 'action', dr?: number, dc?: number } | null}
 */
export function parseGameKeyEvent(e, mode = '1p') {
    if (!e || isTypingTarget(e.target)) return null;
    const code = e.code || '';
    const key = e.key || '';
    const loc = e.location || 0; // 1 = LEFT, 2 = RIGHT, 3 = NUMPAD
    const keyCode = e.keyCode || e.which || 0;

    if (mode === '2p') {
        // 1P (왼쪽): W(위), X(아래), A(왼쪽), D(오른쪽) / 왼쪽 Shift
        if (code === 'KeyW') return { player: 1, type: 'move', dr: -1, dc: 0 };
        if (code === 'KeyX') return { player: 1, type: 'move', dr: 1, dc: 0 };
        if (code === 'KeyA') return { player: 1, type: 'move', dr: 0, dc: -1 };
        if (code === 'KeyD') return { player: 1, type: 'move', dr: 0, dc: 1 };
        if (code === 'ShiftLeft' || (loc === 1 && (key === 'Shift' || keyCode === 16))) {
            if (e.repeat) return null;
            return { player: 1, type: 'action' };
        }

        // 2P (오른쪽): 숫자패드 8(위), 2(아래), 4(왼쪽), 6(오른쪽) / 오른쪽 Shift 또는 Enter
        if (code === 'Numpad8' || (loc === 3 && key === '8')) return { player: 2, type: 'move', dr: -1, dc: 0 };
        if (code === 'Numpad2' || (loc === 3 && key === '2')) return { player: 2, type: 'move', dr: 1, dc: 0 };
        if (code === 'Numpad4' || (loc === 3 && key === '4')) return { player: 2, type: 'move', dr: 0, dc: -1 };
        if (code === 'Numpad6' || (loc === 3 && key === '6')) return { player: 2, type: 'move', dr: 0, dc: 1 };

        // 오른쪽 Shift (한글 IME·노트북 호환을 위해 code, location===2, keyCode===16 모두 감지)
        const isRightShift =
            code === 'ShiftRight' ||
            (loc === 2 && (key === 'Shift' || key === 'Process' || keyCode === 16));
        if (isRightShift || code === 'Enter' || code === 'NumpadEnter' || key === 'Enter') {
            if (e.repeat) return null;
            return { player: 2, type: 'action' };
        }
        return null;
    }

    // 1인용 모드: 방향키 + 스페이스바(또는 Enter)
    if (code === 'ArrowUp') return { player: 1, type: 'move', dr: -1, dc: 0 };
    if (code === 'ArrowDown') return { player: 1, type: 'move', dr: 1, dc: 0 };
    if (code === 'ArrowLeft') return { player: 1, type: 'move', dr: 0, dc: -1 };
    if (code === 'ArrowRight') return { player: 1, type: 'move', dr: 0, dc: 1 };
    if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') {
        if (e.repeat) return null;
        return { player: 1, type: 'action' };
    }

    return null;
}

export const CONTROL_GUIDE = {
    '1p': '📱 터치(드래그) · 🖱️ 마우스 클릭 · ⌨️ 방향키 이동 + Space 착수/선택',
    '2p': '1P(왼쪽): W/X/A/D 이동 + 왼쪽 Shift  |  2P(오른쪽): 숫자패드 8/2/4/6 이동 + 오른쪽 Shift(Enter)'
};
