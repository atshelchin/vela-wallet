/**
 * 코어 제목을 이미 보낸 트랜잭션에 대해 말할 때의 한국어(읽는 사람이 보낸 사람이 아님): 서명하는 사람에게
 * 말하는 제목만 3인칭(보낸 사람)으로 바꿔요. 실패했거나 아직 블록에 포함되지 않은 트랜잭션에도 나오므로
 * 일어난 일(과거형)로 쓰지 않고, 트랜잭션이 하는 일로 써요.
 */
export const OBSERVER_KO: Record<string, string> = {
	'Assets leave your account and nothing comes back':
		'보낸 사람 계정에서 자산이 나가고 돌아오는 것 없음',
	'Lets another address move all your tokens of a collection':
		'다른 주소가 한 컬렉션에서 보낸 사람이 가진 토큰을 모두 옮길 수 있게 함',
	'Lets another address move one of your tokens':
		'다른 주소가 보낸 사람이 가진 토큰 하나를 옮길 수 있게 함'
};
