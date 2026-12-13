(ns aoc.day-05-test (:require [clojure.test :refer [deftest is testing]]
                              [aoc.day-05 :as day]))

(deftest button-tests
  (testing "append replaces the initial zero, then appends"
    (is (= 3 ((day/append "3") 0)))
    (is (= 33 ((day/append "3") 3))))

  (testing "division rounds down"
    (is (= 16 ((day/div "7") 118))))

  (testing "octal digits become the displayed decimal number"
    (is (= 173 (day/oct 123))))

  (testing "backspace removes the rightmost digit"
    (is (= 2 (day/bksp 26)))
    (is (= 0 (day/bksp 7)))
    (is (= 0 (day/bksp 0)))))
