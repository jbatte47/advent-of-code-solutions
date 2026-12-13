(ns aoc.day-05
  (:require
   [clojure.string :as str]))

(defn append [digit]
  (fn [v]
    (parse-long (if (not= v 0)
                  (str v digit)
                  digit))))

(defn mult [digit] (partial * (parse-long digit)))

(defn div [digit] #(quot % (parse-long digit)))

(defn swap [old-digit new-digit]
  (fn [v] (parse-long (str/replace (str v) old-digit new-digit))))

(defn oct [value] (parse-long (format "%o" value)))

(defn bksp [value]
  (let [v-str (str value)
        len (count v-str)]
    (if (<= len 1)
      0
      (parse-long (subs v-str 0 (dec len))))))

(defn no-press [value] value)

(defn parse-buttons [input]
  (concat
   (->> (re-seq #"\[([^\]]*)\]" input)
        (map second)
        (map (fn [instruction]
               (case instruction
                 "oct" oct
                 "bksp" bksp
                 (let [nums (re-seq #"\d+" instruction)
                       first-num (first nums)
                       is-swap (boolean (re-find #"->" instruction))]
                   (if is-swap
                     (swap first-num (last nums))
                     (case (first instruction)
                       \* (mult first-num)
                       \/ (div first-num)
                       (append first-num))))))))
   [no-press]))

(defn part-1 [raw-input]
  (let [buttons (parse-buttons raw-input)]
    (->> (for [button-1 buttons
               button-2 buttons
               button-3 buttons]
           (-> 0
               button-1
               button-2
               button-3))
         set
         (reduce +))))

(defn part-2 [raw-input]
  (let [buttons (parse-buttons raw-input)]
    (reduce + (loop [frontier #{0}
                     seen #{0}]
                (if (empty? frontier)
                  seen
                  (let [next-frontier
                        (into #{}
                              (for [value frontier
                                    button buttons
                                    :let [candidate (button value)
                                          next-value (if (<= candidate 9999)
                                                       candidate
                                                       value)]
                                    :when (not (contains? seen next-value))]
                                next-value))]
                    (recur next-frontier (into seen next-frontier))))))))
