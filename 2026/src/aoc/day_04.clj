(ns aoc.day-04
  (:require
   [clojure.string :as str]))

(defn get-code-meta [input-code]
  (let [code-length (count input-code)
        has-garbage (boolean (re-find #"\?" input-code))
        is-garbage (re-matches #"^\?+$" input-code)
        code-vector (vec input-code)]
    {:code code-vector
     :max-length (if is-garbage 1 code-length)
     :min-length (max 1 (- (count (set code-vector))
                           (if has-garbage 1 0)))}))

(defn minimum-pattern-length [code-meta]
  (first
   (for [length (range (:min-length code-meta) (inc (:max-length code-meta)))
         :let [code (:code code-meta)
               buckets (vec (repeat length #{}))
               bucketed (reduce-kv (fn [v idx ch]
                                     (if (= ch \?)
                                       v
                                       (update v (mod idx length) conj ch)))
                                   buckets
                                   code)]
         :when (every? #(<= (count %) 1) bucketed)]
     length)))

(defn part-1 [raw-input]
  (let [codes
        (->> (str/split-lines raw-input)
             (map get-code-meta))]
    (->> codes
         (map minimum-pattern-length)
         (reduce +))))

(defn part-2 [raw-input]
  (let [code-meta
        (->> (str/split-lines raw-input)
             str/join
             get-code-meta)]
    (minimum-pattern-length code-meta)))
